import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  API_ERROR_MESSAGES,
  AUTH_CONTROLLER_PATH,
  AUTH_ENDPOINTS,
  AUTH_ERROR_MESSAGES,
  REFRESH_COOKIE_NAME,
} from '@quality-intelligence/shared/tokens';
import type { LoginResponse, UserProfile } from '@quality-intelligence/shared/types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';
import { LoginDto, loginSchema } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { UserProfileDto } from './dto/user-profile.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { CurrentUser } from './current-user.decorator';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './refresh-cookie';
import { AnyMember } from '../auth/permissions.guard';

@ApiTags(AUTH_CONTROLLER_PATH)
@Controller(AUTH_CONTROLLER_PATH)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post(AUTH_ENDPOINTS.login)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in; returns a JWT and sets an httpOnly refresh cookie' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: HttpStatus.OK, type: LoginResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_MESSAGES.validationFailed })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: AUTH_ERROR_MESSAGES.invalidCredentials,
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: API_ERROR_MESSAGES.tooManyRequests,
  })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    const { accessToken, refreshToken } = await this.authService.login(dto);
    setRefreshCookie(res, refreshToken);
    return { accessToken };
  }

  @Post(AUTH_ENDPOINTS.refresh)
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: 'Get a new JWT from the refresh cookie; the cookie is rotated' })
  @ApiResponse({ status: HttpStatus.OK, type: LoginResponseDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: AUTH_ERROR_MESSAGES.invalidSession })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    const token = readRefreshCookie(req);
    if (!token) throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidSession);
    try {
      const { accessToken, refreshToken } = await this.authService.refresh(token);
      setRefreshCookie(res, refreshToken);
      return { accessToken };
    } catch (error) {
      clearRefreshCookie(res);
      throw error;
    }
  }

  @Post(AUTH_ENDPOINTS.logout)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: 'End this session and clear the refresh cookie' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Signed out' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.authService.logout(readRefreshCookie(req));
    clearRefreshCookie(res);
  }

  @AnyMember()
  @Get(AUTH_ENDPOINTS.me)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user info' })
  @ApiResponse({ status: HttpStatus.OK, type: UserProfileDto })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: AUTH_ERROR_MESSAGES.unauthenticated,
  })
  getMe(@CurrentUser() user: UserProfile): UserProfile {
    return user;
  }
}
