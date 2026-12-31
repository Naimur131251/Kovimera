export interface User {
  id: string;
  name: string;
  username: string;
  email?: string;
  headline?: string;
  targetRole?: string;
  bio?: string;
  location?: string;
  avatarUrl?: string;
  avatarColor?: string;
  verified: boolean;
  level: number;
  xp: number;
  streak: number;
  followers: number;
  following: number;
  isFollowing?: boolean;
  joinedAt?: string;
  track?: string;
  role?: string;
  endorsements?: Endorsement[];
  videoPreferences?: { language: "en" | "bn"; voice: "man" | "woman"; cc: boolean };
  activity?: ActivityDay[];
}

export interface Endorsement {
  mentorName: string;
  mentorUsername?: string;
  text: string;
  createdAt?: string;
}

export interface ActivityDay {
  date: string;
  count: number;
}

export type PostType = "project" | "progress" | "question";

export interface PostAuthor {
  id: string;
  name: string;
  username: string;
  verified: boolean;
  level?: number;
  headline?: string;
  avatarUrl?: string;
  avatarColor?: string;
  isFollowing?: boolean;
  role?: string;
}

export interface PostGroupRef {
  slug: string;
  name: string;
  emoji?: string;
}

export interface Post {
  id: string;
  type: PostType;
  title?: string;
  body: string;
  tags: string[];
  link?: string;
  author: PostAuthor;
  helpful: number;
  inspiring: number;
  myReactions: string[];
  commentsCount: number;
  saved: boolean;
  createdAt?: string;
  group?: PostGroupRef | null;
}

export interface Comment {
  id: string;
  body: string;
  author: PostAuthor;
  createdAt?: string;
}

export interface Concept {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  level: number;
  minutes?: number;
  xp?: number;
  status: "done" | "current" | "locked";
  score?: number;
  track?: string;
}

export interface LevelGroup {
  level: number;
  title: string;
  concepts: Concept[];
  track?: string;
}

export interface LearnData {
  streak: number;
  xp: number;
  level: number;
  trackTitle: string;
  trackSubtitle?: string;
  progressPercent: number;
  provenCount: number;
  totalCount: number;
  continueConcept?: Concept | null;
  levels: LevelGroup[];
  weeklyXp?: number[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  /** May be absent if the server grades answers itself. */
  correctIndex?: number;
  explain?: string;
}

export interface Lesson {
  slug: string;
  title: string;
  level: number;
  levelTitle?: string;
  minutes: number;
  xp: number;
  position?: number;
  totalInLevel?: number;
  flow?: { boxes: { title: string; sub?: string; accent?: boolean }[]; arrows: string[]; caption?: string };
  sections: { key: string; title: string; body: string }[];
  analogy?: string;
  code?: { filename?: string; language?: string; source: string };
  quiz: QuizQuestion[];
  completed: boolean;
  nextLesson?: { slug: string; title: string } | null;
}

export interface ExploreItem {
  id: string;
  kind: "concept" | "post" | "track";
  title: string;
  subtitle?: string;
  topic?: string;
  level?: number;
  slug?: string;
  learners?: number;
  author?: PostAuthor;
}

export interface ExploreData {
  items: ExploreItem[];
  learners: User[];
  challenge?: Challenge | null;
}

export interface VerifiedSkill {
  name: string;
  score: number;
  detail?: string;
  verifiedAt?: string;
  certificateCode?: string;
}

export interface ProfileProject {
  id: string;
  title: string;
  body: string;
  tags: string[];
  liveUrl?: string;
  codeUrl?: string;
  verified?: boolean;
}

export interface Profile {
  user: User;
  skills: VerifiedSkill[];
  canDo: string[];
  projects: ProfileProject[];
  streakDays: number[];
  activeDays?: number;
  posts: Post[];
}

export interface AppNotification {
  id: string;
  type?: string;
  text: string;
  read: boolean;
  createdAt?: string;
  link?: string;
  actor?: PostAuthor;
}

export interface HomeData {
  stories: { user: PostAuthor; streak: number }[];
  mission?: {
    title: string;
    body: string;
    done: number;
    total: number;
    xp: number;
    lessonSlug?: string;
  } | null;
}

/* ---------- Phase 2 ---------- */

export interface Story {
  id: string;
  author: PostAuthor;
  text: string;
  bg: string;
  createdAt?: string;
  expiresAt?: string;
  seen: boolean;
  mine: boolean;
}

export interface Group {
  id: string;
  slug: string;
  name: string;
  description?: string;
  emoji?: string;
  track?: string;
  level?: number;
  memberCount: number;
  joined: boolean;
  postCount: number;
}

export interface Conversation {
  id: string;
  user: PostAuthor;
  lastMessage?: string;
  unread: number;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  fromMe: boolean;
  text: string;
  createdAt?: string;
  /** Tombstone for an unsent message: server returns {deleted:true, text:""}. */
  deleted?: boolean;
}

export interface StudyBuddy {
  user: PostAuthor;
  reason?: string;
}

export interface MissionTask {
  id: string;
  label: string;
  description?: string;
  xp: number;
  done: boolean;
  href: string;
}

export interface Mission {
  date?: string;
  tasks: MissionTask[];
  earnedXp: number;
  totalXp: number;
  completedCount: number;
}

export interface RevisionItem {
  slug: string;
  title: string;
  level?: number;
  track?: string;
  stage?: number;
  dueAt?: string;
  quiz?: { question: string; options: string[] };
}

export interface RevisionData {
  due: RevisionItem[];
  upcoming: RevisionItem[];
  dueCount: number;
}

export interface RevisionAnswer {
  correct: boolean;
  explanation?: string;
  xpAwarded: number;
  nextDueAt?: string;
}

export interface Mistake {
  id: string;
  conceptSlug?: string;
  conceptTitle?: string;
  question: string;
  chosen?: string;
  correctAnswer: string;
  explanation?: string;
  mastered: boolean;
  createdAt?: string;
  manual: boolean;
}

export interface Comparison {
  slug: string;
  title: string;
  a: string;
  b: string;
  summary?: string;
  tag?: string;
}

export interface ComparisonDetail extends Comparison {
  intro?: string;
  rows: { aspect: string; a: string; b: string }[];
  chooseA: string[];
  chooseB: string[];
  verdict?: string;
}

export interface Mentor {
  user: User;
  expertise?: string;
  bio?: string;
  menteeCount?: number;
}

export interface MentorRequest {
  status: string;
  message?: string;
  createdAt?: string;
}

export interface MentorSlot {
  start: string;
  end: string;
  available: boolean;
}

export interface AvailabilityWindow {
  weekday: number; // 0 = Sunday … 6 = Saturday
  startHour: number;
  endHour: number;
}

export interface BookingPerson {
  name: string;
  username: string;
}

export interface Booking {
  id: string;
  start: string;
  end: string;
  status: string;
  topic?: string;
  role?: string;
  mentor: BookingPerson;
  learner: BookingPerson;
}

export interface Challenge {
  id?: string;
  title: string;
  body: string;
  description?: string;
  endsAt?: string;
  participants?: number;
  joined?: boolean;
  xp?: number;
}
