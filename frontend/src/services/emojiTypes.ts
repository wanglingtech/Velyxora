export interface EmojiSkin {
  tone: number;
  hexcode: string;
  emoji: string;
}

export interface RawEmoji {
  label: string;
  hexcode: string;
  emoji: string;
  tags?: string[];
  group?: number;
  order?: number;
  skins?: Array<{
    label?: string;
    tone?: number | number[];
    order?: number;
    hexcode: string;
    emoji: string;
  }>;
}

export interface EmojiEntry {
  hexcode: string;
  emoji: string;
  label: string;
  tags: string[];
  group: number;
  order: number;
  skins: EmojiSkin[];
  /** Pre-normalized haystack for fast local search. */
  searchText: string;
}
