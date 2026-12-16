// Bilingual UI (Phase 3, D4): Vietnamese is the source language, English the pair.
// Namespaces follow the screens: common (nav, cards, footer), home (guest home), catalog (/courses), path (/paths/:id),
// week ("Tuần của tôi"), course (/courses/:id), player (/learning/:courseId), myLearning (/my-learning), learnerHome (a learner's /), cart (/cart, /checkout, /orders/:id), profile (/user-profile),
// paths (/learning-paths and its workspace), studio (/instructor/**: the shell, Tổng quan, Hộp việc, Hồ sơ),
// instructors (/instructors/:id, the public page of an instructor), policies (/policies and /policies/:slug), onboarding (/onboarding), plans (/plans),
// assistant (the assistant panel shared by the player tutor, the drawer and the sheet), campus (/campus and Studio campus), campusClub (learner clubs on the campus),
// friends (friend requests and the friend button, used by the profile and the campus), auth (/login, /register, the code, forgot-password and two-step screens).
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import viCommon from "./vi/common.json";
import viHome from "./vi/home.json";
import viCatalog from "./vi/catalog.json";
import viPath from "./vi/path.json";
import viWeek from "./vi/week.json";
import viCourse from "./vi/course.json";
import viPlayer from "./vi/player.json";
import viMyLearning from "./vi/myLearning.json";
import viLearnerHome from "./vi/learnerHome.json";
import viCart from "./vi/cart.json";
import viProfile from "./vi/profile.json";
import viPaths from "./vi/paths.json";
import viStudio from "./vi/studio.json";
import viInstructors from "./vi/instructors.json";
import viPolicies from "./vi/policies.json";
import viOnboarding from "./vi/onboarding.json";
import viPlans from "./vi/plans.json";
import viTeach from "./vi/teach.json";
import viAssistant from "./vi/assistant.json";
import viReview from "./vi/review.json";
import viCampus from "./vi/campus.json";
import viCampusClub from "./vi/campusClub.json";
import viFriends from "./vi/friends.json";
import viAuth from "./vi/auth.json";
import enCommon from "./en/common.json";
import enHome from "./en/home.json";
import enCatalog from "./en/catalog.json";
import enPath from "./en/path.json";
import enWeek from "./en/week.json";
import enCourse from "./en/course.json";
import enPlayer from "./en/player.json";
import enMyLearning from "./en/myLearning.json";
import enLearnerHome from "./en/learnerHome.json";
import enCart from "./en/cart.json";
import enProfile from "./en/profile.json";
import enPaths from "./en/paths.json";
import enStudio from "./en/studio.json";
import enInstructors from "./en/instructors.json";
import enPolicies from "./en/policies.json";
import enOnboarding from "./en/onboarding.json";
import enPlans from "./en/plans.json";
import enTeach from "./en/teach.json";
import enAssistant from "./en/assistant.json";
import enReview from "./en/review.json";
import enCampus from "./en/campus.json";
import enCampusClub from "./en/campusClub.json";
import enFriends from "./en/friends.json";
import enAuth from "./en/auth.json";

export type Language = "vi" | "en";

const STORAGE_KEY = "cinx.lang";

function storedLanguage(): Language {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    vi: { common: viCommon, home: viHome, catalog: viCatalog, path: viPath, week: viWeek, course: viCourse, player: viPlayer, myLearning: viMyLearning, learnerHome: viLearnerHome, cart: viCart, profile: viProfile, paths: viPaths, studio: viStudio, instructors: viInstructors, policies: viPolicies, onboarding: viOnboarding, plans: viPlans, teach: viTeach, assistant: viAssistant, review: viReview, campus: viCampus, campusClub: viCampusClub, friends: viFriends, auth: viAuth },
    en: { common: enCommon, home: enHome, catalog: enCatalog, path: enPath, week: enWeek, course: enCourse, player: enPlayer, myLearning: enMyLearning, learnerHome: enLearnerHome, cart: enCart, profile: enProfile, paths: enPaths, studio: enStudio, instructors: enInstructors, policies: enPolicies, onboarding: enOnboarding, plans: enPlans, teach: enTeach, assistant: enAssistant, review: enReview, campus: enCampus, campusClub: enCampusClub, friends: enFriends, auth: enAuth },
  },
  lng: storedLanguage(),
  fallbackLng: "vi",
  ns: ["common", "home", "catalog", "path", "week", "course", "player", "myLearning", "learnerHome", "cart", "profile", "paths", "studio", "instructors", "policies", "onboarding", "plans", "assistant", "review", "campus", "campusClub", "friends", "auth"],
  defaultNS: "common",
  interpolation: { escapeValue: false },
});

document.documentElement.lang = i18n.language;

export function setLanguage(language: Language) {
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // storage blocked: the choice lasts for this page view only
  }
}

/** The locale dates and numbers are formatted in: en-US for English, vi-VN otherwise. The one place that decides it. */
export function localeOf(language: string = i18n.language): "en-US" | "vi-VN" {
  return language.startsWith("en") ? "en-US" : "vi-VN";
}

/** Numbers in the current language (1.204 in vi, 1,204 in en). */
export function formatNumber(value: number) {
  return value.toLocaleString(localeOf());
}

/** "20/12" in Vietnamese (the Intl default there is "20-12", which reads as a range), "12/20" in English. */
export function formatDayMonth(date: Date, language: string = i18n.language) {
  if (localeOf(language) === "en-US") return date.toLocaleDateString("en-US", { day: "2-digit", month: "2-digit" });
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** A star rating with one decimal: "4,5" in Vietnamese, "4.5" in English. */
export function formatRating(value: number) {
  return value.toLocaleString(localeOf(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Prices are VND; 0 renders as the "free" label at the call site. */
export function formatVnd(value: number) {
  return i18n.language === "en"
    ? `${value.toLocaleString("en-US")}₫`
    : `${value.toLocaleString("vi-VN")}đ`;
}

export default i18n;
