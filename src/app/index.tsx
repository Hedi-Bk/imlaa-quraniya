import { AuthRouter } from "@/infrastructure/auth";
import { Redirect } from "expo-router";
export default function Index() {
  return (
    <AuthRouter loginRoute="/welcome" publicRoutes={["/login"]}>
      <Redirect href="/(tabs)" />
    </AuthRouter>
  );
}
