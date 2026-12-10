import type { ReviewBoard } from "../types";
import { teachBoard } from "./teach";
import { aiArtifactBoard } from "./ai-artifact";
import { campusBoard } from "./campus";
import { campusSessionsBoard } from "./campus-sessions";
import { labTutorBoard } from "./lab-tutor";
import { labTutorStudioBoard } from "./lab-tutor-studio";
import { labBoard, labStudioBoard } from "./lab";
import { labEnvironmentBoard } from "./lab-environment";
import { labEnvironmentStudioBoard } from "./lab-environment-studio";
import { labProjectBoard } from "./lab-project";
import { labProjectStudioBoard } from "./lab-project-studio";

/** The boards of flows still designing; a closed flow's board is removed with it. */
export const REVIEW_BOARDS: ReviewBoard[] = [teachBoard, aiArtifactBoard, campusSessionsBoard, labTutorBoard, labTutorStudioBoard, labEnvironmentBoard, labEnvironmentStudioBoard, campusBoard, labProjectBoard, labProjectStudioBoard, labBoard, labStudioBoard];
