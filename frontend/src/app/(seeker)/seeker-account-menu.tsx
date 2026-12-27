"use client";

import { ChatCircleTextIcon } from "@phosphor-icons/react/ssr";
import { useState, type ComponentProps } from "react";

import { AccountMenu, type AccountMenuItem } from "@/components/account-menu";

import { FeedbackDialog } from "./feedback-dialog";

export function SeekerAccountMenu({
  items,
  admin,
  ...props
}: ComponentProps<typeof AccountMenu> & { admin?: AccountMenuItem }) {
  const [open, setOpen] = useState(false);
  const feedback: AccountMenuItem = {
    label: "Send Feedback",
    icon: <ChatCircleTextIcon aria-hidden className="size-4" />,
    onSelect: () => setOpen(true),
  };

  return (
    <>
      <AccountMenu {...props} items={[...items, feedback, ...(admin ? [admin] : [])]} />
      <FeedbackDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
