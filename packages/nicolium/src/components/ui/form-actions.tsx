import clsx from 'clsx';
import React from 'react';

interface IFormActions {
  className?: string;
  children: React.ReactNode;
}

/** Container element to house form actions. */
const FormActions: React.FC<IFormActions> = ({ className, children }) => (
  <div className={clsx('form__actions', className)}>{children}</div>
);

export { FormActions as default };
