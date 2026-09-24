import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className="text-2xl">Welcome</CardTitle>
          <CardDescription>
            Sign in to continue, or create a new account.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-3">
          <Button
            render={<Link to="/login" />}
            className="w-full"
          >
            Login
          </Button>

          <Button
            variant="outline"
            render={<Link to="/register" />}
            className="w-full"
          >
            Create an account
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}