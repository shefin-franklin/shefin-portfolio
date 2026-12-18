import styles from './overlay.module.css';

/** Suspend the ornaments from the header, outside the content flow. */
export function ChristmasOverlay({ snow, home }: { snow: boolean; home: boolean }) {
  return (
    <div aria-hidden='true' className={styles.overlay} data-home={home}>
      <div className={styles.scene}>
        <span className={styles.ruby} />
        <span className={styles.star} />
        {home && (
          <>
            <span className={styles.evergreen} />
            <span className={styles.secondStar} />
          </>
        )}
      </div>
      {snow && <div className={styles.snow} />}
    </div>
  );
}
