import { LoginForm } from "@/components/account/LoginForm";
import { Shell } from "@/components/ui/Shell";
import { StudyHeading } from "@/components/ui/StudyHeading";

/** /login: create an account or log in with a username and password. */
export default function LoginPage() {
  return (
    <Shell active="account">
      <StudyHeading title="Welcome to Course Cram">
        Log in, or create an account, to upload your class materials and save your progress.
      </StudyHeading>
      <LoginForm />
    </Shell>
  );
}
