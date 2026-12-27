import { describe, expect, it } from 'vitest';
import { BUILTIN_MODELS, XS75T_MODEL, XS98T_MODEL, detectModelFromDeviceInfo } from '../../data/devices';
import { parseHelloGanssLayoutXml } from '../xmlLayoutParser';

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<device.info>
  <menu macro="1" light_mode="1" screen="1" />
  <screen gif_headlength="256" gif_maxframes="108" width="240" height="135" />
  <Keyboard image="xs87t-layout.png" col_count="17" row_count="6" width="800" height="300">
    <KeyItems>
      <key code="0x29" name="Esc" desc="Esc" key_index="1" light_index="1" row_col="0#0" rect_left="12" rect_top="20" rect_width="36" rect_height="36" fnlayer_disable="0"/>
      <key code="0x3a" name="F1" desc="F1" key_index="2" light_index="2" row_col="0#1" rect_left="96" rect_top="20" rect_width="36" rect_height="36" fnlayer_disable="0"/>
      <key code="0x24" name="&amp;7" desc="&amp;7" key_index="26" light_index="26" row_col="1#7" rect_left="294" rect_top="75" rect_width="36" rect_height="35" fnlayer_disable="0"/>
      <key code="0x34" name="&quot;&apos;" desc="&quot;&apos;" key_index="66" light_index="66" row_col="3#12" rect_left="487" rect_top="157" rect_width="36" rect_height="35" fnlayer_disable="0"/>
      <key code="0x36" name=",&lt;" desc=",&lt;" key_index="81" light_index="81" row_col="4#9" rect_left="386" rect_top="197" rect_width="36" rect_height="35" fnlayer_disable="0"/>
      <key code="0x37" name=".&gt;" desc=".&gt;" key_index="82" light_index="82" row_col="4#10" rect_left="426" rect_top="197" rect_width="36" rect_height="35" fnlayer_disable="0"/>
      <key code="0x30" name="}}" desc="}}" key_index="49" light_index="49" row_col="2#12" rect_left="517" rect_top="116" rect_width="36" rect_height="35" fnlayer_disable="0"/>
      <key code="0xD2" name="Vol +" desc="Vol +" key_index="15" light_index="15" row_col="0#16" rect_left="760" rect_top="16" rect_width="14" rect_height="14" fnlayer_disable="0"/>
    </KeyItems>
  </Keyboard>
</device.info>`;

describe('parseHelloGanssLayoutXml', () => {
  it('parses keys, unescapes XML entities, detects knob and LCD gap', () => {
    const model = parseHelloGanssLayoutXml(SAMPLE_XML, 'xs87t-keyboard.xml');
    expect(model.id).toBe('custom-xs87t');
    expect(model.name).toBe('XS87T');
    expect(model.source).toBe('custom-xml');
    expect(model.verified).toBe(false);
    expect(model.lcd.enabled).toBe(true);
    expect(model.lcd.width).toBe(240);
    expect(model.lcd.height).toBe(135);
    expect(model.keys).toHaveLength(8);
    expect(model.keys.find((k) => k.keyIndex === 26)?.name).toBe('&7');
    expect(model.keys.find((k) => k.keyIndex === 66)?.name).toBe('"\'');
    expect(model.keys.find((k) => k.keyIndex === 81)?.name).toBe(',<');
    expect(model.keys.find((k) => k.keyIndex === 82)?.name).toBe('.>');
    expect(model.keys.find((k) => k.keyIndex === 49)?.name).toBe(']}');
    expect(model.keys.find((k) => k.keyIndex === 15)?.kind).toBe('knob');
    expect(model.decor?.tftMini).toBeDefined();
  });

  it('respects menu screen="0" for screenless keyboards', () => {
    const noScreenXml = SAMPLE_XML.replace('screen="1"', 'screen="0"');
    const model = parseHelloGanssLayoutXml(noScreenXml, 'gs87-keyboard.xml');
    expect(model.name).toBe('GS87');
    expect(model.lcd.enabled).toBe(false);
    expect(model.decor?.tftMini).toBeUndefined();
  });

  it('throws descriptive error on invalid or empty XML', () => {
    expect(() => parseHelloGanssLayoutXml('<root></root>')).toThrow(/未在 XML 中找到任何 <key>/);
    expect(() => parseHelloGanssLayoutXml('')).toThrow(/未在 XML 中找到任何 <key>/);
  });
});

describe('detectModelFromDeviceInfo', () => {
  it('matches builtin XS75T and XS98T by productName', () => {
    const d75 = detectModelFromDeviceInfo(
      { vendorId: 0x05ac, productId: 0x024f, productNames: ['XS75T'] },
      BUILTIN_MODELS
    );
    expect(d75.confident).toBe(true);
    expect(d75.model?.id).toBe(XS75T_MODEL.id);
    expect(d75.reason).toBe('productName');

    const d98 = detectModelFromDeviceInfo(
      { vendorId: 0x05ac, productId: 0x024f, productNames: ['HelloGanss XS98T Keyboard'] },
      BUILTIN_MODELS
    );
    expect(d98.confident).toBe(true);
    expect(d98.model?.id).toBe(XS98T_MODEL.id);
  });

  it('matches custom XML model by productName', () => {
    const custom = parseHelloGanssLayoutXml(SAMPLE_XML, 'xs87t-keyboard.xml');
    const detected = detectModelFromDeviceInfo(
      { vendorId: 0x05ac, productId: 0x024f, productNames: ['XS87T'] },
      [...BUILTIN_MODELS, custom]
    );
    expect(detected.confident).toBe(true);
    expect(detected.model?.id).toBe('custom-xs87t');
  });

  it('returns unconfident for shared 2.4G Dongle', () => {
    const dongle = detectModelFromDeviceInfo(
      { vendorId: 0x05ac, productId: 0x024f, productNames: ['2.4G Dongle'] },
      BUILTIN_MODELS
    );
    expect(dongle.confident).toBe(false);
    expect(dongle.model).toBeNull();
  });

  it('matches unique VID/PID when productName does not match', () => {
    const uniqueModel = {
      ...XS98T_MODEL,
      id: 'custom-gs87',
      name: 'GS87',
      vid: 0x1234,
      pid: 0x5678,
      productMatchNames: ['gs87'],
    };
    const detected = detectModelFromDeviceInfo(
      { vendorId: 0x1234, productId: 0x5678, productNames: ['USB Keyboard'] },
      [...BUILTIN_MODELS, uniqueModel]
    );
    expect(detected.confident).toBe(true);
    expect(detected.model?.id).toBe('custom-gs87');
    expect(detected.reason).toBe('vidPid');
  });
});
