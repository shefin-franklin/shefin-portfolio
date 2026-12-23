import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const alt = 'GradeScope · KTU B.Tech SGPA and CGPA calculator';

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        background: '#123e36',
        color: '#fffde8',
        padding: 80
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 32, color: '#ccf583' }}>KTU B.TECH</span>
        <strong style={{ fontSize: 104, margin: '22px 0' }}>GradeScope</strong>
        <span style={{ fontSize: 42 }}>SGPA, CGPA &amp; target grades</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14 }}>
        {[120, 205, 295].map((height) => (
          <div
            key={height}
            style={{ height, width: 62, borderRadius: 16, background: '#ccf583' }}
          />
        ))}
      </div>
    </div>,
    size
  );
}
