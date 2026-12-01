import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Box from '@mui/material/Box';
import { markdownPreviewSx } from './markdown-preview-styles';

const FRONTMATTER_PATTERN = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

export const stripFrontmatter = (content: string) => content.replace(FRONTMATTER_PATTERN, '');

export interface MarkdownPreviewProps {
  content: string;
}

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  return (
    <Box sx={markdownPreviewSx}>
      <Markdown remarkPlugins={[remarkGfm]}>{stripFrontmatter(content)}</Markdown>
    </Box>
  );
}
