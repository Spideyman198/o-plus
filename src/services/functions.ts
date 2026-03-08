/**
 * Firebase Cloud Functions client.
 * Uses the same Firebase app instance as the rest of the project.
 *
 * Region: us-central1 — matches the default Firebase Functions deployment region.
 * If you deployed to another region (e.g. europe-west1), change REGION below.
 */
import { getFunctions } from "firebase/functions";
import { app } from "./firebase";

const REGION = "us-central1";
export const functions = getFunctions(app, REGION);
