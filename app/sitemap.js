import { committeeMembers } from "@/lib/committeeMembers";
import { getAwards } from "@/lib/awards";

const siteUrl = "https://aairemaidevieducationalandsocialfoundation.org";

export default async function sitemap() {
  const { awards } = await getAwards();
  const paths = [
    "",
    "/awards",
    ...committeeMembers.map((member) => `/people/${member.slug}`),
    ...awards.map((award) => `/awards/${award.slug}`),
  ];

  return paths.map((path) => ({
    url: `${siteUrl}${path}`,
  }));
}
