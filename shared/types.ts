// Shared types between server and client

export interface VideoResult {
  id: string;
  title: string;
  url: string;
  channel: string;
  duration: string;
  views?: string;
  filesizeBytes?: number;
  thumbnail?: string;
  description?: string;
}

export interface SearchRequest {
  query: string;
  maxResults?: number;
}

export interface SearchResponse {
  results: VideoResult[];
  query: string;
  count: number;
}

export interface PlayRequest {
  url: string;
  mode: 'browser' | 'mpv';
}

export interface PlayResponse {
  streamUrl?: string;   // proxy URL for <video> element
  embedUrl?: string;    // YouTube iframe embed URL (preferred when available)
  mode: 'browser' | 'mpv';
  launched?: boolean;
  error?: string;
}

export interface DownloadRequest {
  url: string;
  format?: string;
  confirmRights: true;          // Must be explicitly true
  title?: string;
  outputDir?: string;
}

export interface DownloadResponse {
  jobId: string;
}

export type JobStatus = 'queued' | 'running' | 'success' | 'failed';

export interface Job {
  id: string;
  url: string;
  title?: string;
  format: string;
  status: JobStatus;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  outputPath?: string;
  fileSizeBytes?: number;
  error?: string;
  logs: string[];
}

export interface JobsResponse {
  active: Job[];
  history: Job[];
}

export interface JobLogsResponse {
  id: string;
  logs: string[];
  status: JobStatus;
}

export interface DependencyStatus {
  name: string;
  installed: boolean;
  version?: string;
  installCommand: string;
  required: boolean;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  dependencies: DependencyStatus[];
  downloadDir: string;
}

export interface AppSettings {
  downloadDir: string;
  maxResults: number;
  playerMode: 'browser' | 'mpv' | 'auto';
}

export interface ApiError {
  error: string;
  details?: string;
}
