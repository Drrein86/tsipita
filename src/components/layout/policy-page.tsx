import type { ReactNode } from "react";

export function PolicyPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="bg-grain relative min-h-[70svh] pt-28 pb-20 sm:pt-32">
      <article className="text-ash mx-auto max-w-3xl px-5 leading-relaxed sm:px-6 [&_h2]:text-bone [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-2xl [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:ps-6 [&_a]:text-bone [&_a]:underline [&_a]:underline-offset-4">
        <h1 className="text-bone text-[clamp(2.25rem,7vw,3.5rem)] leading-none">{title}</h1>
        <p className="text-ash/80 text-[0.88rem]">עודכן לאחרונה: {updated}</p>
        {children}
      </article>
    </div>
  );
}

export function ContactLine({ phone, email }: { phone: string | null; email: string | null }) {
  if (!phone && !email) return <>דרך הטלפון של המסעדה.</>;
  return (
    <>
      {phone ? (
        <>
          בטלפון <span className="num" dir="ltr">{phone}</span>
        </>
      ) : null}
      {phone && email ? " או " : null}
      {email ? (
        <>
          במייל{" "}
          <a href={`mailto:${email}`} dir="ltr">
            {email}
          </a>
        </>
      ) : null}
      .
    </>
  );
}
