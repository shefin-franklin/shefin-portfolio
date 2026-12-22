export const siteSettings = [
  [
    'health',
    'System health',
    'Updates every 15 seconds. Mail status reflects the last delivery attempt.'
  ],
  ['activity', 'Activity', 'Latest 150 actions and service errors. Records expire after 90 days.'],
  [
    'inbox',
    'Inbox',
    'Read and reply to the latest 200 visitor enquiries. Conversations expire after 180 days.'
  ],
  ['bios', 'Link pages', 'Review reported and hidden pages or look up a published username.'],
  ['schedule', 'Schedule', 'Maintenance and publication times use your device’s local time zone.'],
  ['analytics', 'Analytics', 'Most viewed pages in the past 30 days.'],
  ['seo', 'SEO', 'Review page titles, descriptions and links. Length warnings are guidelines.'],
  ['screens', 'Error pages', 'Leave any field blank to use the default text.'],
  [
    'backups',
    'Backups',
    'Version history for the past 30 days. Download important copies for storage off site.'
  ],
  ['bin', 'Recycle bin', 'Recover removed entries as drafts. Renamed addresses also appear here.'],
  ['security', 'Security', 'Manage two-factor authentication and your active sessions.']
] as const;
export const settingsUrl = (id: string) => '/admin/tools?tab=' + id;
export function selectedSetting(tab: string | null) {
  return siteSettings.find(([id]) => id === tab) ?? siteSettings[0];
}
