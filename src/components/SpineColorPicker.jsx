import React, { useEffect, useState } from 'react';

const palette = [
  ['Forest', '#134630'], ['Black', '#121814'], ['Navy', '#18335e'], ['Plum', '#542239'],
  ['Clay', '#943f27'], ['Ochre', '#b7802e'], ['Natural', '#d3c7ad'], ['White', '#f8f5e9'],
];

export default function SpineColorPicker({ color, disabled, onChange }) {
  const [screenPicker, setScreenPicker] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => setScreenPicker(typeof window.EyeDropper === 'function'), []);

  async function pickFromScreen() {
    setMessage('');
    try {
      const { sRGBHex } = await new window.EyeDropper().open();
      onChange(sRGBHex);
    } catch (error) {
      if (error.name !== 'AbortError') setMessage('Could not sample that color. Use the color picker or palette.');
    }
  }

  return (
    <fieldset disabled={disabled} className="mb-3 space-y-2">
      <legend className="text-lg">Spine color</legend>
      <div className="flex flex-wrap items-center gap-2">
        {palette.map(([label, swatch]) => (
          <button key={swatch} type="button" aria-label={label + ' spine'} aria-pressed={color.toLowerCase() === swatch}
            className="size-7 cursor-pointer rounded border border-[#C5FAD5]/45 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-[#FFEE32]"
            style={{ backgroundColor: swatch }} onClick={() => onChange(swatch)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-9 items-center gap-2 rounded border border-[#C5FAD5]/45 px-2 text-base">
          <input type="color" aria-label="Custom spine color" value={color} onChange={(event) => onChange(event.currentTarget.value)} className="size-6 cursor-pointer" />
          Custom
        </label>
        {screenPicker && <button type="button" className="min-h-9 cursor-pointer rounded border border-[#C5FAD5]/45 px-2 text-base hover:bg-[#185338]" onClick={pickFromScreen}>Pick from Screen</button>}
      </div>
      {message && <p role="status" className="text-sm text-[#FFD8E9]">{message}</p>}
    </fieldset>
  );
}
