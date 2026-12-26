"use client";

import dynamic from "next/dynamic";

/*
 * The client code of the project pages, each piece in its own chunk so a page
 * only downloads what it renders. The bundler puts every client component a
 * route imports into one chunk unless it is imported dynamically here, on the
 * client. They still render on the server.
 */

export const QuernoExperience = dynamic(() => import("@/components/projects/querno-experience").then((m) => m.QuernoExperience));
export const GalleryGlowExperience = dynamic(() => import("@/components/projects/gallery-glow-experience").then((m) => m.GalleryGlowExperience));
export const BikeTrackExperience = dynamic(() => import("@/components/projects/biketrack-experience").then((m) => m.BikeTrackExperience));
export const TernpostExperience = dynamic(() => import("@/components/projects/ternpost-experience").then((m) => m.TernpostExperience));
export const ProjectDetailView = dynamic(() => import("@/components/project-detail").then((m) => m.ProjectDetailView));

export const GluiPreview = dynamic(() => import("@/components/projects/glui-preview").then((m) => m.GluiPreview));
export const AtlasWorkflow = dynamic(() => import("@/components/projects/atlasllm-workflow").then((m) => m.AtlasWorkflow));
export const Scanner = dynamic(() => import("@/components/projects/nlp-phishing-scanner").then((m) => m.Scanner));
export const MugshotPress = dynamic(() => import("@/components/projects/mugshot-press").then((m) => m.MugshotPress));
export const MugshotMonth = dynamic(() => import("@/components/projects/mugshot-month").then((m) => m.MugshotMonth));
export const RamelliTour = dynamic(() => import("@/components/projects/ramelli-tour").then((m) => m.RamelliTour));
export const RamelliOrb = dynamic(() => import("@/components/projects/ramelli-orb").then((m) => m.RamelliOrb));
