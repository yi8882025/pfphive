import { canvasSize, upload, type AspectRatio } from './apparel';
import { apparelCopyFacts } from './apparel-copy-facts';
import articles from './clothing-help.json';
import { MAX_TRANSFER_FILES } from '@/shared/lib/phone-transfer/store';

function dimensions(ratio: AspectRatio) {
  const { width, height } = canvasSize(ratio);
  return `${width} × ${height}`;
}

const facts: Record<string, string | number> = {
  ...apparelCopyFacts,
  batchFiles: MAX_TRANSFER_FILES,
  minShortSide: upload.minShortSide,
  maxMB: upload.maxBytes / (1024 * 1024),
  squareSize: dimensions('1:1'),
  portrait45Size: dimensions('4:5'),
  portrait34Size: dimensions('3:4'),
};

export default articles.map((article) => ({
  ...article,
  paragraphs: article.paragraphs.map((text) =>
    text.replace(/\[\[(\w+)\]\]/g, (_, key: string) => {
      if (!(key in facts)) throw new Error('Unknown clothing help fact: ' + key);
      return String(facts[key]);
    })
  ),
}));
