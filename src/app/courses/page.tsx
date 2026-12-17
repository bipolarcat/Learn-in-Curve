import { createClient } from "@/lib/supabase/server";
import { getUserCourses } from "@/lib/courses";
import { CATALOG_COURSES } from "@/lib/courses-catalog";
import { CoursesCatalog } from "@/components/CoursesCatalog";
import { V4Courses } from "@/components/v4-site/V4Courses";
import { SoftNavBackLink } from "@/components/SoftNavBackLink";
import {
  parseSoftNavFrom,
  SOFT_NAV_BACK,
} from "@/lib/soft-nav-back";
import styles from "./CoursesPage.module.css";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

export const metadata = pageMetadata({
  path: "/courses",
  title: buildTitle("Courses"),
  description:
    "Pick your course. APM PMQ in 5 Days and PFQ in 2 Days are live - structured revision, practice questions, and timed mocks for each exam.",
});

type CoursesPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isSignedIn = !!user;

  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    return <V4Courses courses={CATALOG_COURSES} isSignedIn={isSignedIn} />;
  }

  const enrolledSlugs = user
    ? (await getUserCourses(user.id, supabase)).map((course) => course.slug)
    : [];

  const from = parseSoftNavFrom((await searchParams)?.from);
  const back = from === "home" ? SOFT_NAV_BACK.home : null;

  return (
    <section
      id="catalogue"
      className={`${styles.catalogue} relative`}
    >
      <div className="wrap relative z-10">
        {back ? (
          <SoftNavBackLink
            href={back.href}
            label={back.label}
            busyLabel={back.busyLabel}
            className={styles.back}
          />
        ) : null}
        <CoursesCatalog
          courses={CATALOG_COURSES}
          isSignedIn={isSignedIn}
          enrolledSlugs={enrolledSlugs}
        />
      </div>
    </section>
  );
}
