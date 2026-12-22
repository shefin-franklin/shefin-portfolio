import { defaultPalette, palettes, type Palette } from '#shared/profile-art';
import { paletteStyle } from './colours';
import s from './artwork.module.css';

export function PalettePicker({
  value = defaultPalette,
  onChange
}: {
  value?: Palette;
  onChange: (palette: Palette) => void;
}) {
  return (
    <fieldset className={s.themes}>
      <legend>Colour palette</legend>
      <div className={s.swatches}>
        {palettes.map((palette) => (
          <button
            type='button'
            key={palette}
            aria-pressed={value === palette}
            onClick={() => onChange(palette)}
          >
            <span aria-hidden style={paletteStyle(palette)} />
            {palette}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
