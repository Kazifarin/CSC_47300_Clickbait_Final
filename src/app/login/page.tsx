import { LoginForm } from "@/components/account/LoginForm";
import { Shell } from "@/components/ui/Shell";
import { StarField } from "@/components/ui/StarField";

/** /login: create an account or log in with a username and password. */
export default function LoginPage() {
  return (
    <Shell wide active="account">
      <section className="login-layout" aria-labelledby="login-title">
        <div className="login-intro">
          <StarField />
          <div className="login-constellation" aria-hidden="true"><span /></div>
          <div className="login-copy">
            <h1 id="login-title">Welcome to <em>Course Cram.</em></h1>
            <p>Log in or create an account to upload your class materials and save your progress.</p>
          </div>
        </div>
        <div className="login-panel">
          <LoginForm />
        </div>
      </section>
    </Shell>
  );
}
