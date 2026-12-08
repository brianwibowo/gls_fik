// Shared GCL data contracts.

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: 'user' | 'admin';
  avatar?: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  thumbnail: string; // path to webp or URL
  order: number;
  createdAt: string;
}

export interface Video {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  execution?: string;
  driveFileId: string; // Google Drive file ID for embed
  driveLink: string;   // Full shareable link
  thumbnail: string;
  duration: string;
  level: string;
  episodeNum: number;
  isFree: boolean;     // true = watchable without login
  createdAt: string;
  checklistItems?: ChecklistDefinition[];
  checklistVersion?: string;
}

export interface ChecklistDefinition {
  id: string;
  name: string;
  points?: number | null;
}

export type LearningStatus = 'pending' | 'review' | 'understood';

export interface LearningItem extends ChecklistDefinition {
  status: LearningStatus;
  note: string;
}

export interface LearningTrackerData {
  videoId: string;
  items: LearningItem[];
  personalNote: string;
  totalCount: number;
  understoodCount: number;
  reviewCount: number;
  pendingCount: number;
  percentage: number;
}

export interface VideoPlayback {
  driveFileId: string;
  driveLink: string;
}

export interface AuthSession {
  user: Omit<User, 'password'>;
  loginAt: string;
}

export type ReportItemStatus = 'pending' | 'understood';

export interface AthleteReportItem {
  id: string;
  name: string;
  points?: number | null;
  status: ReportItemStatus;
  note: string;
}

export interface AthleteReport {
  id: string;
  userId: string;
  coachName: string;
  videoId: string;
  videoTitle: string;
  videoLevel: string;
  categoryId: string;
  categoryName: string;
  athleteName: string;
  club: string;
  region: string;
  totalCount: number;
  masteredCount: number;
  unmasteredCount: number;
  percentage: number;
  items: AthleteReportItem[];
  earnedPoints?: number;
  totalPoints?: number;
  scoringVersion?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AthleteReportInput {
  athleteName: string;
  club: string;
  region: string;
  items: AthleteReportItem[];
}

export interface VideoReportsResponse {
  reports: AthleteReport[];
  recentClubs: string[];
  recentRegions: string[];
}
