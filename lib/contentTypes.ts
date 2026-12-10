export interface BlogPost {
  id: string;
  title: string;
  content: string;
  date: string;
  /**
   * Where the post was first published, from `canonical:` in its front
   * matter. Set when the post is a copy of an article that lives elsewhere
   * (e.g. the author's own blog); search engines are then pointed there.
   */
  canonical?: string;
}

export type Thought = {
  id: string;
  content: string;
  timestamp: string;
  image?: string;
};

export interface AboutPage {
  content: string;
}
