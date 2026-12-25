import type { ButtonHTMLAttributes } from "react";
import { cx } from "../../lib/cx";
import styles from "./Button.module.css";

/**
 * The button design language:
 *  - primary     commit / permanent action (velvet block, cut corner)
 *  - spend       the headline money action on a screen — greenlight, buy, sign
 *                (solid green block, cut corner; money is green everywhere)
 *  - spendMinor an optional/secondary money spend that shares a screen with a
 *                headline spend — e.g. a rewrite pass next to GREENLIGHT
 *                (green ghost outline, fills on hover; keeps green meaning money
 *                but stops every spend from shouting equally)
 *  - secondary   navigation / reversible (square ghost outline)
 *  - danger      destructive / writes off value (red)
 * Shape carries meaning: actions have a notched corner, navigation stays square.
 */
type Variant = "primary" | "spend" | "spendMinor" | "secondary" | "danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant };

/** brutalist button */
export function Button({ variant = "primary", className, ...rest }: ButtonProps) {
  return <button className={cx(styles.btn, styles[variant], className)} {...rest} />;
}
