export interface VideoRendererProps {
  video: any;
  onPress: (video: any) => void;
}

export interface BangumiRendererProps {
  item: any;
  searchedKeyword: string;
}

export interface MovieRendererProps {
  item: any;
  searchedKeyword: string;
}

export interface ArticleRendererProps {
  item: any;
  searchedKeyword: string;
  onPressArticle: (item: any) => void;
  onPressAuthorAvatar?: () => void;
}

export interface UserRendererProps {
  item: any;
  searchedKeyword: string;
  onPressAvatar: () => void;
  onPress: () => void;
}

export interface LiveRendererProps {
  item: any;
  searchedKeyword: string;
  onPress: () => void;
}

export interface TopPickRendererProps {
  kind: 'bangumi' | 'ft' | 'user' | 'video';
  payload: any;
  searchedKeyword: string;
  onPress: () => void;
}
