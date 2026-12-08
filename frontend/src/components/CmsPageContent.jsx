import { usePublishedPage } from "../api/pages";

// Shows what an editor published for this page in the CMS, at the top of the page.
// Renders nothing for a draft, an unknown page or an unreachable API, so the page
// always keeps its built-in content underneath.
//
// Body format (plain text, so nothing an editor types can run as HTML):
//   a blank line starts a new paragraph, a line starting with "## " is a heading.

function renderBody(body) {
  return body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, i) =>
      block.startsWith("## ") ? (
        <h2 key={i} style={{ margin: "28px 0 10px", fontSize: "22px", fontWeight: 800, color: "#001F3F" }}>
          {block.slice(3)}
        </h2>
      ) : (
        <p key={i} style={{ margin: "0 0 16px", fontSize: "17px", lineHeight: 1.7, color: "#334155", whiteSpace: "pre-line" }}>
          {block}
        </p>
      )
    );
}

export default function CmsPageContent({ slug }) {
  const page = usePublishedPage(slug);
  if (!page) return null;

  return (
    <section aria-label={page.title} style={{ backgroundColor: "#FFFFFF", borderBottom: "1px solid #E2E8F0" }}>
      {page.heroImage && (
        <img src={page.heroImage} alt="" style={{ width: "100%", maxHeight: "340px", objectFit: "cover", display: "block" }} />
      )}
      <div style={{ maxWidth: "860px", margin: "0 auto", padding: "40px 24px" }}>
        <h1 style={{ margin: "0 0 12px", fontSize: "34px", fontWeight: 800, color: "#001F3F" }}>{page.title}</h1>
        {page.summary && (
          <p style={{ margin: "0 0 24px", fontSize: "19px", lineHeight: 1.6, color: "#64748B" }}>{page.summary}</p>
        )}
        {renderBody(page.body)}
      </div>
    </section>
  );
}
