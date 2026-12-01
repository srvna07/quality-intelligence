import { join } from 'path';
import { getConfig } from '../config/env.config';

export const TRACE_ARTIFACT_NAME = 'trace.zip';

export const runDirectory = (runId: string) => join(getConfig().RUN_ARTIFACTS_DIR, runId);

export const runArtifactPath = (runId: string, name: string) => join(runDirectory(runId), name);
