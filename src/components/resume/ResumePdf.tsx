// Resume templates rendered with @react-pdf/renderer. The PDF holds real, selectable text
// in standard fonts and a single column, so applicant tracking systems read it in order.
import { Document, Font, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ResumeData, ResumeTemplate } from "@/lib/types";

// Never split words with hyphens: ATS keyword matching needs whole words.
Font.registerHyphenationCallback((word) => [word]);

interface Theme {
  font: string;
  bold: string;
  italic: string;
  size: number;
  nameSize: number;
  accent: string;
  ink: string;
  muted: string;
  gap: number;
  pad: number;
  center: boolean;
  headingCase: "upper" | "title";
  headingRule: boolean;
}

const THEMES: Record<ResumeTemplate, Theme> = {
  classic: { font: "Times-Roman", bold: "Times-Bold", italic: "Times-Italic", size: 10.5, nameSize: 22, accent: "#1d1c1a", ink: "#1d1c1a", muted: "#4a4640", gap: 10, pad: 42, center: true, headingCase: "upper", headingRule: true, },
  modern: { font: "Helvetica", bold: "Helvetica-Bold", italic: "Helvetica-Oblique", size: 9.8, nameSize: 24, accent: "#a85a32", ink: "#1d1c1a", muted: "#5f5b55", gap: 11, pad: 40, center: false, headingCase: "upper", headingRule: false, },
  compact: { font: "Helvetica", bold: "Helvetica-Bold", italic: "Helvetica-Oblique", size: 9.2, nameSize: 18, accent: "#1d1c1a", ink: "#1d1c1a", muted: "#55514b", gap: 7, pad: 32, center: false, headingCase: "upper", headingRule: true, },
  executive: { font: "Times-Roman", bold: "Times-Bold", italic: "Times-Italic", size: 10.8, nameSize: 26, accent: "#3a3731", ink: "#1d1c1a", muted: "#55514b", gap: 13, pad: 48, center: false, headingCase: "upper", headingRule: true, },
};

const filled = (s: string) => s.trim().length > 0;

// The built-in PDF fonts only cover Windows-1252. Swap common symbols they lack, drop the rest,
// so nothing turns into a wrong character in the PDF or in an ATS.
const SWAPS: Record<string, string> = { "₹": "INR ", "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "✓": "", "★": "", "●": "•", "▪": "•", "◦": "•", "\u2009": " ", "\u202F": " " };
const CP1252 = /[^\t\n\x20-\x7E\xA0-\xFF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201A\u201C-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/g;
export const pdfSafe = (v: string) => v.replace(/[₹→←≥≤✓★●▪◦\u2009\u202F]/g, (c) => SWAPS[c] ?? "").replace(CP1252, "").replace(/ {2,}/g, " ");

function clean<T>(v: T): T {
  if (typeof v === "string") return pdfSafe(v) as T;
  if (Array.isArray(v)) return v.map(clean) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) as T;
  return v;
}
const dates = (a: string, b: string) => [a, b].filter(filled).join(" – ");
const href = (l: string) => (/^https?:\/\//i.test(l) ? l : /@/.test(l) ? `mailto:${l}` : `https://${l}`);

export function ResumePdf({ data: raw, template }: { data: ResumeData; template: ResumeTemplate }) {
  const t = THEMES[template];
  const data = clean(raw);
  const s = StyleSheet.create({
    page: { paddingVertical: t.pad, paddingHorizontal: t.pad + 4, fontFamily: t.font, fontSize: t.size, color: t.ink, lineHeight: 1.35 },
    name: { fontFamily: t.bold, fontSize: t.nameSize, lineHeight: 1.1, color: template === "modern" ? t.ink : t.accent, textAlign: t.center ? "center" : "left" },
    headline: { fontSize: t.size + 1.5, color: template === "modern" ? t.accent : t.muted, textAlign: t.center ? "center" : "left", marginTop: Math.round(t.nameSize * 0.45) },
    contact: { textAlign: t.center ? "center" : "left", marginTop: 5, color: t.muted, fontSize: t.size - 0.5 },
    sep: { color: "#a9a49b" },
    link: { color: t.muted, textDecoration: "none" },
    section: { marginTop: t.gap },
    heading: {
      fontFamily: t.bold,
      fontSize: t.size + (template === "executive" ? 1 : 0.5),
      color: t.accent,
      paddingBottom: 2.5,
      marginBottom: 5,
      borderBottomWidth: t.headingRule ? 0.8 : 0,
      borderBottomColor: template === "classic" ? t.ink : "#cbc6bd",
    },
    row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    title: { fontFamily: t.bold, flexShrink: 1, paddingRight: 8 },
    when: { color: t.muted, fontSize: t.size - 0.5, flexShrink: 0 },
    sub: { color: t.muted, fontFamily: t.italic, marginTop: 1 },
    item: { marginBottom: t.gap * 0.55 },
    bullet: { flexDirection: "row", marginTop: 2, paddingRight: 6 },
    dot: { width: 10, color: t.muted },
    bulletText: { flex: 1 },
    para: { color: t.ink },
  });

  const heading = (label: string) => <Text style={s.heading}>{t.headingCase === "upper" ? label.toUpperCase() : label}</Text>;
  const bulletList = (items: string[]) =>
    items.filter(filled).map((b, i) => (
      <View key={i} style={s.bullet} wrap={false}>
        <Text style={s.dot}>•</Text>
        <Text style={s.bulletText}>{b}</Text>
      </View>
    ));

  const contact = [data.email, data.phone, data.location, ...data.links].filter(filled);
  const skills = data.skills.filter((x) => filled(x.items));
  const certs = data.certifications.filter(filled);
  const wins = data.achievements.filter(filled);

  return (
    <Document title={`${data.name || "Resume"} – Resume`} author={data.name || undefined} subject="Resume" creator="Hirebench Resume Builder" producer="Hirebench">
      <Page size="A4" style={s.page}>
        <View>
          <Text style={s.name}>{data.name || "Your Name"}</Text>
          {filled(data.headline) && <Text style={s.headline}>{data.headline}</Text>}
          {contact.length > 0 && (
            <Text style={s.contact}>
              {contact.map((c, i) => [
                i > 0 ? <Text key={`s${i}`} style={s.sep}>{"  |  "}</Text> : null,
                c === data.phone || c === data.location ? <Text key={i}>{c}</Text> : <Link key={i} src={href(c)} style={s.link}>{c}</Link>,
              ])}
            </Text>
          )}
        </View>

        {filled(data.summary) && (
          <View style={s.section}>
            {heading("Summary")}
            <Text style={s.para}>{data.summary}</Text>
          </View>
        )}

        {data.experience.length > 0 && (
          <View style={s.section}>
            {heading("Experience")}
            {data.experience.map((e) => (
              <View key={e.id} style={s.item}>
                <View style={s.row} wrap={false}>
                  <Text style={s.title}>{[e.title, e.org].filter(filled).join(", ")}</Text>
                  <Text style={s.when}>{dates(e.start, e.end)}</Text>
                </View>
                {filled(e.location) && <Text style={s.sub}>{e.location}</Text>}
                {bulletList(e.bullets)}
              </View>
            ))}
          </View>
        )}

        {data.projects.length > 0 && (
          <View style={s.section}>
            {heading("Projects")}
            {data.projects.map((p) => (
              <View key={p.id} style={s.item}>
                <View style={s.row} wrap={false}>
                  <Text style={s.title}>{p.name}{filled(p.tech) ? <Text style={{ fontFamily: t.font, color: t.muted }}>{`  |  ${p.tech}`}</Text> : null}</Text>
                  {filled(p.link) && <Link src={href(p.link)} style={[s.when, s.link]}>{p.link}</Link>}
                </View>
                {bulletList(p.bullets)}
              </View>
            ))}
          </View>
        )}

        {data.education.length > 0 && (
          <View style={s.section}>
            {heading("Education")}
            {data.education.map((e) => (
              <View key={e.id} style={s.item} wrap={false}>
                <View style={s.row}>
                  <Text style={s.title}>{[e.degree, e.school].filter(filled).join(", ")}</Text>
                  <Text style={s.when}>{dates(e.start, e.end)}</Text>
                </View>
                {(filled(e.location) || filled(e.detail)) && <Text style={s.sub}>{[e.location, e.detail].filter(filled).join(" · ")}</Text>}
              </View>
            ))}
          </View>
        )}

        {skills.length > 0 && (
          <View style={s.section}>
            {heading("Skills")}
            {skills.map((k) => (
              <Text key={k.id} style={{ marginBottom: 2 }}>
                {filled(k.label) && <Text style={{ fontFamily: t.bold }}>{`${k.label}: `}</Text>}
                {k.items}
              </Text>
            ))}
          </View>
        )}

        {certs.length > 0 && (
          <View style={s.section}>
            {heading("Certifications")}
            {bulletList(certs)}
          </View>
        )}

        {wins.length > 0 && (
          <View style={s.section}>
            {heading("Achievements")}
            {bulletList(wins)}
          </View>
        )}
      </Page>
    </Document>
  );
}
