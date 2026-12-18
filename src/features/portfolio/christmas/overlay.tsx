import styles from './overlay.module.css';

/** Pure decoration. It occupies no layout space and cannot intercept clicks or focus. */
export function ChristmasOverlay({ snow, home }: { snow: boolean; home: boolean }) {
  return (
    <div aria-hidden='true' className={styles.overlay} data-home={home}>
      <div className={styles.lights} />
      {snow && <div className={styles.snow} />}
    </div>
  );
}
