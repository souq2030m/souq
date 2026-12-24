/**
 * Universal SouqDesign Import tests (PPTX multi-slide, theme colors, tables, ODP, SVG, JSON, ZIP, Google Drive URLs, magic bytes).
 * Run: npx tsx src/features/souqdesign/importService.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { importPptxFile } from '../../services/canvaPptImport';
import {
  detectAndWrapRemoteBlob,
  importDesignFromFile,
  normalizeImportUrl,
} from './importService';

async function buildMultiSlidePptx(): Promise<File> {
  const zip = new JSZip();
  const w = Math.round(1280 * (914400 / 96));
  const h = Math.round(720 * (914400 / 96));
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:sldIdLst>
        <p:sldId id="256" r:id="rId2"/>
        <p:sldId id="257" r:id="rId1"/>
      </p:sldIdLst>
      <p:sldSz cx="${w}" cy="${h}"/>
    </p:presentation>`,
  );
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  );
  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements><a:clrScheme name="Custom"><a:accent1><a:srgbClr val="11AA66"/></a:accent1><a:dk1><a:srgbClr val="121212"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1></a:clrScheme></a:themeElements></a:theme>`,
  );
  const boxX = Math.round(80 * (914400 / 96));
  const boxY = Math.round(80 * (914400 / 96));
  const boxW = Math.round(900 * (914400 / 96));
  const boxH = Math.round(140 * (914400 / 96));
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:cSld>
        <p:bg><p:bgPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></p:bgPr></p:bg>
        <p:spTree>
          <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
          <p:grpSpPr/>
          <p:sp>
            <p:nvSpPr><p:cNvPr id="2" name="Star"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
            <p:spPr>
              <a:xfrm><a:off x="${boxX}" y="${boxY}"/><a:ext cx="${boxW}" cy="${boxH}"/></a:xfrm>
              <a:prstGeom prst="star5"><a:avLst/></a:prstGeom>
              <a:solidFill><a:schemeClr val="accent1"/></a:solidFill>
            </p:spPr>
            <p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="4800" b="1"><a:schemeClr val="accent1"/></a:rPr><a:t>Slide One Title</a:t></a:r></a:p></p:txBody>
          </p:sp>
        </p:spTree>
      </p:cSld>
    </p:sld>`,
  );
  zip.file(
    'ppt/slides/slide2.xml',
    `<?xml version="1.0"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:cSld>
        <p:spTree>
          <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
          <p:grpSpPr/>
          <p:graphicFrame>
            <p:nvGraphicFramePr><p:cNvPr id="3" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
            <p:xfrm><a:off x="${boxX}" y="${boxY}"/><a:ext cx="${boxW}" cy="${boxH * 2}"/></p:xfrm>
            <a:graphic><a:graphicData><a:tbl>
              <a:tblGrid><a:gridCol w="${boxW / 2}"/><a:gridCol w="${boxW / 2}"/></a:tblGrid>
              <a:tr h="${boxH}">
                <a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>Product</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>
                <a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>Price</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>
              </a:tr>
            </a:tbl></a:graphicData></a:graphic>
          </p:graphicFrame>
        </p:spTree>
      </p:cSld>
    </p:sld>`,
  );
  const buf = await zip.generateAsync({ type: 'arraybuffer' });
  return new File([buf], 'deck-two-slides.pptx', {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

async function run() {
  // 1) Multi-slide PPTX + custom theme color + star5 shape + table slide
  const multiPptx = await buildMultiSlidePptx();
  const parsed = await importPptxFile(multiPptx);
  assert.equal(parsed.slides?.length, 2, 'should import both slides in sldIdLst order');
  assert.ok(parsed.slides![0].layers.some((l) => l.text === 'Slide One Title'), 'slide 1 title parsed');
  assert.ok(
    parsed.slides![0].layers.some((l) => l.fontColor === '#11aa66'),
    'theme accent1 color (#11aa66) should resolve from theme1.xml',
  );
  assert.ok(
    parsed.slides![1].layers.some((l) => l.text === 'Product') &&
      parsed.slides![1].layers.some((l) => l.text === 'Price'),
    'slide 2 table cells should become editable text layers',
  );

  // 2) Universal importer wraps multi-slide PPTX into 2 editable pages
  const normPptx = await importDesignFromFile(multiPptx);
  assert.equal(normPptx.sourceFormat, 'pptx');
  assert.equal(normPptx.pages.length, 2);
  assert.equal(normPptx.pages[0].showPptxLayers, true);

  // 3) ZIP containing PPTX auto-extracts and imports seamlessly
  const outerZip = new JSZip();
  outerZip.file('nested/inside.pptx', new Uint8Array(await multiPptx.arrayBuffer()));
  const zipFile = new File([await outerZip.generateAsync({ type: 'arraybuffer' })], 'bundle.zip', {
    type: 'application/zip',
  });
  const normZip = await importDesignFromFile(zipFile);
  assert.equal(normZip.sourceFormat, 'pptx');
  assert.equal(normZip.pages.length, 2);

  // 4) SVG import preserves exact viewBox dimensions
  const svgFile = new File(
    ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="#7c3aed"/></svg>'],
    'logo.svg',
    { type: 'image/svg+xml' },
  );
  const normSvg = await importDesignFromFile(svgFile);
  assert.equal(normSvg.width, 800);
  assert.equal(normSvg.height, 400);
  assert.equal(normSvg.pages[0].layers.length, 1);

  // 5) Google Drive / Slides / Drawings / Dropbox URL normalizer
  const gSlides = normalizeImportUrl('https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOp/edit#slide=id.p');
  assert.equal(gSlides.downloadUrl, 'https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOp/export/pptx');
  assert.equal(gSlides.isGoogleSlides, true);

  const gDrive = normalizeImportUrl('https://drive.google.com/file/d/1XyZ_987654321/view?usp=sharing');
  assert.equal(gDrive.downloadUrl, 'https://drive.google.com/uc?export=download&id=1XyZ_987654321');
  assert.equal(gDrive.isGoogleDrive, true);

  const gDraw = normalizeImportUrl('https://docs.google.com/drawings/d/1DrawId123/edit');
  assert.equal(gDraw.downloadUrl, 'https://docs.google.com/drawings/d/1DrawId123/export/svg');

  const dropbox = normalizeImportUrl('https://www.dropbox.com/s/abc123/deck.pptx?dl=0');
  assert.ok(dropbox.downloadUrl.includes('dl=1'));

  assert.throws(() => normalizeImportUrl('https://drive.google.com/drive/folders/12345'), /DRIVE_FOLDER_UNSUPPORTED/);

  // 6) Magic-byte sniffer recognizes extensionless Google Drive PPTX download & rejects private HTML
  const wrapped = await detectAndWrapRemoteBlob(
    new Blob([await multiPptx.arrayBuffer()]),
    'drive-file-1234',
    'application/octet-stream',
  );
  assert.ok(wrapped.name.endsWith('.pptx'), `expected .pptx extension, got ${wrapped.name}`);

  await assert.rejects(
    () => detectAndWrapRemoteBlob(new Blob(['<!DOCTYPE html><html>Sign in</html>']), 'drive-file', 'text/html'),
    /DRIVE_LINK_PRIVATE_OR_HTML/,
  );

  // 7) Smoke test ALL real PPTX files in public/souqdesign-pptx/
  const sampleDir = path.resolve(process.cwd(), 'public', 'souqdesign-pptx');
  if (fs.existsSync(sampleDir)) {
    const pptxFiles = fs.readdirSync(sampleDir).filter((f) => f.endsWith('.pptx'));
    for (const f of pptxFiles) {
      const buf = fs.readFileSync(path.join(sampleDir, f));
      const file = new File([buf], f, {
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      });
      const res = await importDesignFromFile(file);
      assert.ok(res.pages.length >= 1, `${f} should have >=1 page`);
      assert.ok(res.pages[0].layers.length >= 1, `${f} should have >=1 editable layer`);
    }
    console.log(`Verified ${pptxFiles.length} real PPTX files from public/souqdesign-pptx/`);
  }

  console.log('importService.test.ts: ALL PASSED');
}

void run().catch((err) => {
  console.error(err);
  process.exit(1);
});
