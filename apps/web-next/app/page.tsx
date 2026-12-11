import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ListMusic, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth/auth";
import { signUpAllowed } from "@/lib/auth/sign-up";
import { APP_TITLE } from "@/lib/config/app-title";
import { BRAND_IMAGE } from "@/lib/config/brand-image";

/** Signed-in visitors have no use for the sales pitch -- send them to their dashboard. */
async function RedirectIfSignedIn() {
  const session = await getSession();

  if (session?.user) {
    redirect("/dashboard");
  }

  return null;
}

export default function Page() {
  const open = signUpAllowed();

  return (
    <main className="flex flex-col">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <section className="mx-auto max-w-3xl px-4 py-24 text-center">
        {BRAND_IMAGE && (
          // The width and height only hint at the shape before it loads; the
          // image keeps its own proportions, at most the width of the text.
          <Image
            src={BRAND_IMAGE}
            alt={APP_TITLE}
            width={640}
            height={640}
            loading="eager"
            sizes="(min-width: 640px) 576px, 100vw"
            className="mx-auto mb-10 h-auto w-full max-w-xl rounded-lg"
          />
        )}
        <h1 className="mb-6 text-5xl font-bold">
          Browse and build song lists together.
        </h1>
        <p className="mb-10 text-lg text-muted-foreground">
          Search the catalog, curate lists, and keep track of the songs your
          crew cares about.
        </p>
        <div className="flex flex-col items-center gap-3">
          <Button
            size="lg"
            nativeButton={false}
            render={<Link href={open ? "/sign-up" : "/sign-in"} />}
          >
            {open ? "Get started" : "Sign in"}
          </Button>
          {open && (
            <p className="text-sm text-muted-foreground">
              Free to join. No credit card required.
            </p>
          )}
        </div>
      </section>

      <section className="border-t border-border py-20">
        <div className="mx-auto grid max-w-4xl gap-10 px-4 md:grid-cols-3">
          <div className="flex flex-col gap-3">
            <Search className="size-6 text-primary" />
            <h3 className="text-lg font-semibold">Search the catalog</h3>
            <p className="text-sm text-muted-foreground">
              Find any song or artist in the shared catalog in a few keystrokes.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <ListMusic className="size-6 text-primary" />
            <h3 className="text-lg font-semibold">Curate lists</h3>
            <p className="text-sm text-muted-foreground">
              Group songs into themed lists, from best covers to workout jams.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <Users className="size-6 text-primary" />
            <h3 className="text-lg font-semibold">Share with your crew</h3>
            <p className="text-sm text-muted-foreground">
              Keep everyone pointed at the same catalog and the same lists.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
