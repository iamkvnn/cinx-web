import type { GallerySection } from "../types";
import { primitiveSections } from "./primitives";
import { foundationSection } from "./foundation";
import { learnerSections } from "./learner";
import { studioSections } from "./studio";

export const sections: GallerySection[] = [foundationSection, ...primitiveSections, ...learnerSections, ...studioSections];
