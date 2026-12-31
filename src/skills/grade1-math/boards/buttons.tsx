import React from "react";
import { CheckButton as KitCheck, type PressProps } from "../../kit/early";
import { tx } from "../internal/i18n";

export { Press, QUIET } from "../../kit/early";

export const CheckButton: React.FC<Pick<PressProps, "onClick" | "disabled" | "shaking">> = (props) => <KitCheck {...props} label={tx("check")} />;
