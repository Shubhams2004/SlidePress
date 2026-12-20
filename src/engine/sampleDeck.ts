import JSZip from 'jszip';

/**
 * Generates a real, spec-compliant binary .pptx OpenXML file entirely in the browser
 * so users can test SlidePress immediately without hunting for a PowerPoint file.
 */
export async function generateSamplePptxFile(): Promise<File> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slides/slide3.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slides/slide4.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
  <Override PartName="/ppt/notesSlides/notesSlide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`
  );

  zip.file(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>Q4 Product Strategy &amp; Architecture</dc:title>
  <dc:creator>SlidePress Sample Studio</dc:creator>
</cp:coreProperties>`
  );

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>
    <p:sldId id="256" r:id="rId2"/>
    <p:sldId id="257" r:id="rId3"/>
    <p:sldId id="258" r:id="rId4"/>
    <p:sldId id="259" r:id="rId5"/>
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide3.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide4.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Meridian Cobalt">
  <a:themeElements>
    <a:clrScheme name="Meridian Cobalt">
      <a:dk1><a:srgbClr val="0F172A"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2>
      <a:lt2><a:srgbClr val="F1F5F9"/></a:lt2>
      <a:accent1><a:srgbClr val="1D4ED8"/></a:accent1>
      <a:accent2><a:srgbClr val="0284C7"/></a:accent2>
      <a:accent3><a:srgbClr val="059669"/></a:accent3>
      <a:accent4><a:srgbClr val="D97706"/></a:accent4>
      <a:accent5><a:srgbClr val="4F46E5"/></a:accent5>
      <a:accent6><a:srgbClr val="DC2626"/></a:accent6>
      <a:hlink><a:srgbClr val="2563EB"/></a:hlink>
      <a:folHlink><a:srgbClr val="6D28D9"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Meridian Typography">
      <a:majorFont><a:latin typeface="Plus Jakarta Sans"/></a:majorFont>
      <a:minorFont><a:latin typeface="DM Sans"/></a:minorFont>
    </a:fontScheme>
  </a:themeElements>
</a:theme>`
  );

  // Slide 1: Cover with gradient background & geometric accent
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:gradFill>
          <a:gsLst>
            <a:gs pos="0"><a:srgbClr val="0F172A"/></a:gs>
            <a:gs pos="100000"><a:srgbClr val="1E3A8A"/></a:gs>
          </a:gsLst>
          <a:lin ang="2700000"/>
        </a:gradFill>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="1" name="AccentOrb"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="8900000" y="-900000"/><a:ext cx="4600000" cy="4600000"/></a:xfrm>
          <a:prstGeom prst="ellipse"/>
          <a:solidFill><a:srgbClr val="3B82F6"><a:alpha val="18000"/></a:srgbClr></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Kicker"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="850000" y="1650000"/><a:ext cx="7000000" cy="450000"/></a:xfrm>
          <a:prstGeom prst="rect"/><a:noFill/><a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr anchor="t"/>
          <a:p>
            <a:r><a:rPr sz="1500" b="1" spc="120"><a:solidFill><a:srgbClr val="93C5FD"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr>
            <a:t>ANNUAL REVIEW  ·  FY 2026</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Title"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="850000" y="2180000"/><a:ext cx="9200000" cy="1800000"/></a:xfrm>
          <a:prstGeom prst="rect"/><a:noFill/><a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr anchor="t"/>
          <a:p>
            <a:r><a:rPr sz="4800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr>
            <a:t>Q4 Product Strategy</a:t></a:r><a:br/>
            <a:r><a:rPr sz="4800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr>
            <a:t>&amp; Platform Architecture</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Subtitle"/><p:nvPr><p:ph type="subTitle"/></p:nvPr></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="850000" y="4250000"/><a:ext cx="7600000" cy="900000"/></a:xfrm>
          <a:prstGeom prst="rect"/><a:noFill/><a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr anchor="t"/>
          <a:p><a:pPr><a:lnSpc><a:spcPct val="135000"/></a:lnSpc></a:pPr>
            <a:r><a:rPr sz="1900"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr>
            <a:t>Prepared for executive review. Generated as a real OpenXML presentation to verify local font rendering, gradients, tables, and embedded charts.</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="5" name="Divider"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="850000" y="5750000"/><a:ext cx="10492000" cy="20000"/></a:xfrm>
          <a:prstGeom prst="rect"/>
          <a:solidFill><a:srgbClr val="FFFFFF"><a:alpha val="22000"/></a:srgbClr></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="6" name="Footer"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="850000" y="5920000"/><a:ext cx="7000000" cy="400000"/></a:xfrm>
          <a:prstGeom prst="rect"/><a:noFill/><a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr anchor="t"/>
          <a:p>
            <a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="94A3B8"/></a:solidFill><a:latin typeface="JetBrains Mono"/></a:rPr>
            <a:t>Sample Deck  ·  SlidePress Local Engine  ·  4 Slides (16:9)</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`
  );

  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/notesSlides/notesSlide1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:sp>
    <p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr>
    <p:txBody><a:bodyPr/><a:p><a:r><a:t>Opening talking points: highlight Q4 revenue acceleration, zero-upload local processing reliability, and typography fidelity across operating systems.</a:t></a:r></a:p></p:txBody>
  </p:sp></p:spTree></p:cSld>
</p:notes>`
  );

  // Slide 2: Executive Pillars + KPI cards
  zip.file(
    'ppt/slides/slide2.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="1" name="HeaderTitle"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="720000" y="560000"/><a:ext cx="10752000" cy="700000"/></a:xfrm><a:prstGeom prst="rect"/><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr>
        <p:txBody><a:bodyPr anchor="t"/><a:p>
          <a:r><a:rPr sz="3000" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>Key Delivery Milestones</a:t></a:r>
        </a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Card1"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="720000" y="1560000"/><a:ext cx="3320000" cy="1800000"/></a:xfrm>
          <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 6000"/></a:avLst></a:prstGeom>
          <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
          <a:ln w="12700"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="240000" rIns="240000" tIns="220000" bIns="200000" anchor="t"/>
          <a:p><a:pPr><a:spcAft><a:spcPts val="800"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="3800" b="1"><a:solidFill><a:schemeClr val="accent1"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>99.4%</a:t></a:r>
          </a:p>
          <a:p><a:pPr><a:spcAft><a:spcPts val="400"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="1500" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Layout Preservation</a:t></a:r>
          </a:p>
          <a:p><a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="64748B"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Exact shape coordinates, gradients, and nested groups rendered natively.</a:t></a:r></p:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Card2"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="4436000" y="1560000"/><a:ext cx="3320000" cy="1800000"/></a:xfrm>
          <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 6000"/></a:avLst></a:prstGeom>
          <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
          <a:ln w="12700"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="240000" rIns="240000" tIns="220000" bIns="200000" anchor="t"/>
          <a:p><a:pPr><a:spcAft><a:spcPts val="800"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="3800" b="1"><a:solidFill><a:schemeClr val="accent3"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>0 KB</a:t></a:r>
          </a:p>
          <a:p><a:pPr><a:spcAft><a:spcPts val="400"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="1500" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Uploaded to Servers</a:t></a:r>
          </a:p>
          <a:p><a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="64748B"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Files are unzipped, parsed, rasterized, and packaged strictly in memory.</a:t></a:r></p:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Card3"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="8152000" y="1560000"/><a:ext cx="3320000" cy="1800000"/></a:xfrm>
          <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 6000"/></a:avLst></a:prstGeom>
          <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
          <a:ln w="12700"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="240000" rIns="240000" tIns="220000" bIns="200000" anchor="t"/>
          <a:p><a:pPr><a:spcAft><a:spcPts val="800"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="3800" b="1"><a:solidFill><a:schemeClr val="accent5"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>288 DPI</a:t></a:r>
          </a:p>
          <a:p><a:pPr><a:spcAft><a:spcPts val="400"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="1500" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Print-Ready Output</a:t></a:r>
          </a:p>
          <a:p><a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="64748B"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Selectable DPI presets with optional searchable PDF text overlays.</a:t></a:r></p:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="5" name="BulletPanel"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="720000" y="3820000"/><a:ext cx="10752000" cy="2350000"/></a:xfrm>
          <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst></a:prstGeom>
          <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
          <a:ln w="12700"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="320000" rIns="320000" tIns="260000" bIns="240000" anchor="t"/>
          <a:p><a:pPr><a:spcAft><a:spcPts val="1000"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="1700" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>Browser-Native Conversion Pipeline</a:t></a:r>
          </a:p>
          <a:p><a:pPr><a:marL val="280000"/><a:indent val="-180000"/><a:spcAft><a:spcPts val="700"/></a:spcAft><a:buChar char="•"/><a:buClr><a:schemeClr val="accent1"/></a:buClr></a:pPr>
            <a:r><a:rPr sz="1400" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Embedded font extraction: </a:t></a:r>
            <a:r><a:rPr sz="1400"><a:solidFill><a:srgbClr val="475569"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>De-obfuscates ODTTF/TTF font streams inside PPTX archives and registers them via the FontFace API.</a:t></a:r>
          </a:p>
          <a:p><a:pPr><a:marL val="280000"/><a:indent val="-180000"/><a:spcAft><a:spcPts val="700"/></a:spcAft><a:buChar char="•"/><a:buClr><a:schemeClr val="accent1"/></a:buClr></a:pPr>
            <a:r><a:rPr sz="1400" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Local font upload support: </a:t></a:r>
            <a:r><a:rPr sz="1400"><a:solidFill><a:srgbClr val="475569"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Drop corporate .ttf, .otf, or .woff2 files in the Fonts tab to match proprietary typefaces offline.</a:t></a:r>
          </a:p>
          <a:p><a:pPr><a:marL val="280000"/><a:indent val="-180000"/><a:buChar char="•"/><a:buClr><a:schemeClr val="accent1"/></a:buClr></a:pPr>
            <a:r><a:rPr sz="1400" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Batch export &amp; diagnostics: </a:t></a:r>
            <a:r><a:rPr sz="1400"><a:solidFill><a:srgbClr val="475569"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Queue multiple decks at once, inspect slide thumbnails, download a bundled ZIP, and audit every conversion log.</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`
  );

  // Slide 3: Table + Embedded Chart
  zip.file(
    'ppt/slides/slide3.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="1" name="Title"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="720000" y="560000"/><a:ext cx="10752000" cy="640000"/></a:xfrm><a:prstGeom prst="rect"/><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr>
        <p:txBody><a:bodyPr anchor="t"/><a:p>
          <a:r><a:rPr sz="3000" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>Quarterly Revenue Breakdown</a:t></a:r>
        </a:p></p:txBody>
      </p:sp>
      <p:graphicFrame>
        <p:nvGraphicFramePr><p:cNvPr id="2" name="RevenueTable"/></p:nvGraphicFramePr>
        <p:xfrm><a:off x="720000" y="1520000"/><a:ext cx="5050000" cy="4000000"/></p:xfrm>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
          <a:tbl>
            <a:tblGrid>
              <a:gridCol w="1650000"/>
              <a:gridCol w="1100000"/>
              <a:gridCol w="1100000"/>
              <a:gridCol w="1200000"/>
            </a:tblGrid>
            <a:tr h="720000">
              <a:tc><a:txBody><a:p><a:r><a:rPr sz="1200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>Region</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>Q3</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>Q4</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>YoY</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:tcPr></a:tc>
            </a:tr>
            <a:tr h="720000">
              <a:tc><a:txBody><a:p><a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>North America</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="334155"/></a:solidFill></a:rPr><a:t>$4.2M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>$5.6M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="059669"/></a:solidFill></a:rPr><a:t>+33%</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
            </a:tr>
            <a:tr h="720000">
              <a:tc><a:txBody><a:p><a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>EMEA</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="334155"/></a:solidFill></a:rPr><a:t>$2.9M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>$3.8M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="059669"/></a:solidFill></a:rPr><a:t>+31%</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:tcPr></a:tc>
            </a:tr>
            <a:tr h="720000">
              <a:tc><a:txBody><a:p><a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>Asia-Pacific</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="334155"/></a:solidFill></a:rPr><a:t>$2.1M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>$3.2M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="059669"/></a:solidFill></a:rPr><a:t>+52%</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></a:tcPr></a:tc>
            </a:tr>
            <a:tr h="720000">
              <a:tc><a:txBody><a:p><a:r><a:rPr sz="1200" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>Total</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="EFF6FF"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="1E3A8A"/></a:solidFill></a:rPr><a:t>$9.2M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="EFF6FF"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="1E3A8A"/></a:solidFill></a:rPr><a:t>$12.6M</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="EFF6FF"/></a:solidFill></a:tcPr></a:tc>
              <a:tc><a:txBody><a:p><a:pPr algn="r"/><a:r><a:rPr sz="1200" b="1"><a:latin typeface="JetBrains Mono"/><a:solidFill><a:srgbClr val="1D4ED8"/></a:solidFill></a:rPr><a:t>+37%</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="EFF6FF"/></a:solidFill></a:tcPr></a:tc>
            </a:tr>
          </a:tbl>
        </a:graphicData></a:graphic>
      </p:graphicFrame>
      <p:graphicFrame>
        <p:nvGraphicFramePr><p:cNvPr id="3" name="RevenueChart"/></p:nvGraphicFramePr>
        <p:xfrm><a:off x="6150000" y="1520000"/><a:ext cx="5320000" cy="4000000"/></p:xfrm>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart r:id="rId1"/>
        </a:graphicData></a:graphic>
      </p:graphicFrame>
    </p:spTree>
  </p:cSld>
</p:sld>`
  );

  zip.file(
    'ppt/slides/_rels/slide3.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/charts/chart1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <c:spPr>
    <a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill>
    <a:ln w="12700"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln>
  </c:spPr>
  <c:chart>
    <c:title><c:tx><c:rich><a:p><a:r><a:t>Regional Output ($M)</a:t></a:r></a:p></c:rich></c:tx></c:title>
    <c:plotArea>
      <c:barChart>
        <c:barDir val="col"/>
        <c:dLbls><c:showVal val="1"/></c:dLbls>
        <c:ser>
          <c:tx><c:v>Q3</c:v></c:tx>
          <c:spPr><a:solidFill><a:srgbClr val="94A3B8"/></a:solidFill></c:spPr>
          <c:cat><c:strRef><c:strCache><c:pt idx="0"><c:v>N. America</c:v></c:pt><c:pt idx="1"><c:v>EMEA</c:v></c:pt><c:pt idx="2"><c:v>APAC</c:v></c:pt></c:strCache></c:strRef></c:cat>
          <c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>4.2</c:v></c:pt><c:pt idx="1"><c:v>2.9</c:v></c:pt><c:pt idx="2"><c:v>2.1</c:v></c:pt></c:numCache></c:numRef></c:val>
        </c:ser>
        <c:ser>
          <c:tx><c:v>Q4</c:v></c:tx>
          <c:spPr><a:solidFill><a:srgbClr val="1D4ED8"/></a:solidFill></c:spPr>
          <c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>5.6</c:v></c:pt><c:pt idx="1"><c:v>3.8</c:v></c:pt><c:pt idx="2"><c:v>3.2</c:v></c:pt></c:numCache></c:numRef></c:val>
        </c:ser>
      </c:barChart>
    </c:plotArea>
    <c:legend><c:legendPos val="b"/></c:legend>
  </c:chart>
</c:chartSpace>`
  );

  // Slide 4: Process Flow with Vector Arrows + Typography Spec
  zip.file(
    'ppt/slides/slide4.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="1" name="Title"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="720000" y="560000"/><a:ext cx="10752000" cy="640000"/></a:xfrm><a:prstGeom prst="rect"/><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr>
        <p:txBody><a:bodyPr anchor="t"/><a:p>
          <a:r><a:rPr sz="3000" b="1"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>Next Quarter Execution Plan</a:t></a:r>
        </a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Step1"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="720000" y="1900000"/><a:ext cx="3200000" cy="1450000"/></a:xfrm>
          <a:prstGeom prst="chevron"/>
          <a:solidFill><a:srgbClr val="1E293B"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="320000" rIns="320000" anchor="ctr"/><a:p><a:pPr algn="ctr"/>
          <a:r><a:rPr sz="1800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>01. Ingest &amp; Parse</a:t></a:r><a:br/>
          <a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>OOXML zip + XML tree</a:t></a:r>
        </a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Step2"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="4150000" y="1900000"/><a:ext cx="3200000" cy="1450000"/></a:xfrm>
          <a:prstGeom prst="chevron"/>
          <a:solidFill><a:srgbClr val="1D4ED8"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="320000" rIns="320000" anchor="ctr"/><a:p><a:pPr algn="ctr"/>
          <a:r><a:rPr sz="1800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>02. Font Match</a:t></a:r><a:br/>
          <a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="DBEAFE"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Embedded &amp; local faces</a:t></a:r>
        </a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Step3"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="7580000" y="1900000"/><a:ext cx="3200000" cy="1450000"/></a:xfrm>
          <a:prstGeom prst="homePlate"/>
          <a:solidFill><a:srgbClr val="059669"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="320000" rIns="320000" anchor="ctr"/><a:p><a:pPr algn="ctr"/>
          <a:r><a:rPr sz="1800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>03. PDF Export</a:t></a:r><a:br/>
          <a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="D1FAE5"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>High-DPI + ZIP bundle</a:t></a:r>
        </a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="5" name="TypeNote"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="720000" y="4050000"/><a:ext cx="10060000" cy="1750000"/></a:xfrm>
          <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst></a:prstGeom>
          <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
          <a:ln w="12700"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln>
        </p:spPr>
        <p:txBody><a:bodyPr lIns="300000" rIns="300000" tIns="240000" anchor="t"/>
          <a:p><a:pPr><a:spcAft><a:spcPts val="600"/></a:spcAft></a:pPr>
            <a:r><a:rPr sz="1500" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill><a:latin typeface="Plus Jakarta Sans"/></a:rPr><a:t>Typography Check: </a:t></a:r>
            <a:r><a:rPr sz="1400" i="1"><a:solidFill><a:srgbClr val="334155"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>Italic runs, </a:t></a:r>
            <a:r><a:rPr sz="1400" u="sng"><a:solidFill><a:srgbClr val="1D4ED8"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>underlined links</a:t></a:r>
            <a:r><a:rPr sz="1400"><a:solidFill><a:srgbClr val="334155"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>, </a:t></a:r>
            <a:r><a:rPr sz="1400" strike="sngStrike"><a:solidFill><a:srgbClr val="64748B"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>strikethrough text</a:t></a:r>
            <a:r><a:rPr sz="1400"><a:solidFill><a:srgbClr val="334155"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>, and H</a:t></a:r>
            <a:r><a:rPr sz="1400" baseline="-25000"><a:solidFill><a:srgbClr val="334155"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>2</a:t></a:r>
            <a:r><a:rPr sz="1400"><a:solidFill><a:srgbClr val="334155"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>O / E=mc</a:t></a:r>
            <a:r><a:rPr sz="1400" baseline="30000"><a:solidFill><a:srgbClr val="334155"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t>2</a:t></a:r>
            <a:r><a:rPr sz="1400"><a:solidFill><a:srgbClr val="334155"/></a:solidFill><a:latin typeface="DM Sans"/></a:rPr><a:t> scripts.</a:t></a:r>
          </a:p>
          <a:p>
            <a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="475569"/></a:solidFill><a:latin typeface="JetBrains Mono"/></a:rPr><a:t>0123456789  ·  Monospace alignment verified locally in browser</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  return new File([blob], 'Q4_Product_Strategy_Sample.pptx', {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}
