import * as authController from "@/controllers/auth";
import { factory } from "@/lib/factory";

export const authRoutes = factory
  .createApp()
  .post("/sign-up/email", ...authController.signUp)
  .post("/sign-in/email", ...authController.signIn)
  .post("/sign-out", ...authController.signOut)
  .post("/change-password", ...authController.changePassword)
  .get("/get-session", ...authController.getSession)
  .post("/refresh", ...authController.refresh)
  .get("/jwks", ...authController.jwks);
