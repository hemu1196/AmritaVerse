/** Original semantic campus colours, usable in canvas labels and HTML. */
export const CAMPUS_COLORS: Record<string,string> = {
  academic:'#76b9ff',hostel:'#ffba87',library:'#d4afff',hall:'#c6a7ff',
  food:'#ffd173',sports:'#83e5ac',health:'#ffa6bc',shop:'#f0ce85',
  worship:'#d4bcff',parking:'#9fb9d5',road:'#a7bfce',other:'#a6d9d5',
};
export function campusColor(category:string):string { return CAMPUS_COLORS[category]??'#9bb8ca'; }
export const ACCENT_THEMES = ['midnight','jade','violet'] as const;
export type AccentTheme = typeof ACCENT_THEMES[number];
export function parseAccent(value:string|null):AccentTheme {
  return ACCENT_THEMES.find(x=>x===value)??'midnight';
}
