export const discovery = ["Classmate or friend", "Instructor", "Reddit", "Search", "Other"];
export const experience = ["Studying for an exam", "Class or clinic practice", "A challenge with friends", "Just curious", "Other"];
const tags: Record<string,string> = { reddit: "Reddit link", challenge: "Challenge link", instructor: "Instructor link", email: "Email link", club: "Student club link", instagram: "Instagram link" };
export const channels = [...Object.values(tags), "Reddit", "Search", "Social", "Other website", "Direct or unknown", "Internal"];

export function sourceForVisit(query: string, referrer: string, host: string) {
  const tag = new URLSearchParams(query).get("utm_source")?.toLowerCase() || "";
  if (Object.prototype.hasOwnProperty.call(tags, tag)) return tags[tag];
  if (!referrer) return "Direct or unknown";
  try {
    const domain = new URL(referrer).hostname;
    if (domain === host) return "Internal";
    if (/(^|\.)(reddit\.com|redd\.it)$/.test(domain)) return "Reddit";
    if (/(^|\.)(google\.[a-z]{2,3}(\.[a-z]{2})?|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.test(domain)) return "Search";
    if (/(^|\.)(instagram\.com|t\.co|facebook\.com|linkedin\.com|tiktok\.com)$/.test(domain)) return "Social";
    return "Other website";
  } catch { return "Direct or unknown"; }
}
