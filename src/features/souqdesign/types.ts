export type Lang = 'en' | 'ar';

export type TemplateCategory =
  | 'Products'
  | 'Offers'
  | 'Banners'
  | 'Social'
  | 'Logos'
  | 'Reels';

export interface DesignTemplate {
  id: string;
  nameEn: string;
  nameAr: string;
  category: TemplateCategory;
  width: number;
  height: number;
  gradient: [string, string];
  accent: string;
  headlineAr: string;
  headlineEn: string;
  subAr: string;
  subEn?: string;
  premium?: boolean;
  kind: 'post' | 'logo' | 'banner' | 'reel';
  sourcePptx?: string;
  previewUrl?: string;
  thumbUrl?: string;
}

export type ElementShapeKind =
  | 'star'
  | 'heart'
  | 'circle'
  | 'square'
  | 'bolt'
  | 'crown'
  | 'tag'
  | 'badge'
  | 'bag'
  | 'cart'
  | 'truck'
  | 'percent'
  | 'sparkles'
  | 'gift'
  | 'phone'
  | 'chat'
  | 'pin'
  | 'clock'
  | 'shield'
  | 'award'
  | 'flame'
  | 'coffee'
  | 'gem'
  | 'camera';

export type SouqDesignLayer = {
  id: string;
  type: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontColor: string;
  bgColor?: string;
  isBold?: boolean;
  isItalic?: boolean;
  fontWeight?: number;
  isUnderline?: boolean;
  isStrike?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  letterSpacing?: number;
  lineHeight?: number;
  textShadow?: boolean;
  textOutline?: boolean;
  textHighlight?: boolean;
  textCurve?: boolean;
  opacity?: number;
  rotation?: number;
  imageUrl?: string;
  originalImageUrl?: string;
  imageFit?: 'cover' | 'contain';
  flipX?: boolean;
  flipY?: boolean;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  dropShadow?: boolean;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  blur?: number;
  fontFamily?: string;
  shapeKind?: ElementShapeKind;
  locked?: boolean;
  hidden?: boolean;
  fromPptx?: boolean;
};

export type SouqDesignPageState = {
  id: string;
  title: string;
  headline: string;
  subline: string;
  imageUrl: string;
  originalImageUrl?: string;
  gradient: [string, string];
  layers: SouqDesignLayer[];
  overlayText: boolean;
  showPptxLayers?: boolean;
  hidden?: boolean;
  locked?: boolean;
};

export type SouqDesignJson = {
  souqDesign: true;
  templateId?: string | null;
  headline: string;
  subline: string;
  fontName: string;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  shadow: boolean;
  outline: boolean;
  textHighlight?: boolean;
  textCurve?: boolean;
  animation?: string;
  imageUrl?: string | null;
  previewDataUrl?: string | null;
  width: number;
  height: number;
  gradient: [string, string];
  accent: string;
  fullBleed?: boolean;
  layers?: SouqDesignLayer[];
  pages?: SouqDesignPageState[];
  adjustments?: {
    corner?: number;
    brightness?: number;
    contrast?: number;
    saturation?: number;
    blur?: number;
    opacity?: number;
    borderWidth?: number;
    borderColor?: string;
    imageShadow?: boolean;
    flipX?: boolean;
    flipY?: boolean;
    imageFit?: 'cover' | 'contain';
  };
};

export type EditorPanelKey = 'templates' | 'elements' | 'text' | 'brand' | 'uploads' | 'layers' | 'tools' | 'projects';
export type EditorToolbarTab = 'font' | 'color' | 'effects' | 'animate' | 'position' | 'image';

export type EditorOpenOptions = {
  width?: number;
  height?: number;
  title?: string;
  initialPanel?: EditorPanelKey;
  initialToolbarTab?: EditorToolbarTab;
  openToolbar?: boolean;
  autoQr?: boolean;
};
