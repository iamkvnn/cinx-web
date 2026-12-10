// learning/.../catalog/dto/response/InstructorPublicResponse.java, the public page of one verified instructor.
// Never carries the email, phone, CV or application fields.

export interface InstructorPublicCategory {
  id: string;
  name: string;
  courseCount: number;
}

export interface InstructorPublicResponse {
  /** Same id as `CourseResponse.instructor.id`. */
  id: string;
  name: string;
  avatarUrl?: string | null;
  /** Plain text, up to 2000 characters; line breaks separate paragraphs. */
  bio?: string | null;
  /** `yyyy-MM-dd`, the date the profile was created. */
  joinedAt?: string | null;
  publishedCourseCount: number;
  /** Summed over the courses; a learner in two courses counts twice. */
  enrollmentCount: number;
  /** Weighted by each course's rating count; null when nothing is rated. */
  ratingAverage?: number | null;
  ratingCount: number;
  categories: InstructorPublicCategory[];
}
