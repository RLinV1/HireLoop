"use client";

import { ChatCircleTextIcon, ConfettiIcon } from "@phosphor-icons/react/ssr";
import { useState, type ComponentProps } from "react";

import { AccountMenu, type AccountMenuItem } from "@/components/account-menu";

import { FeedbackDialog } from "./feedback-dialog";
import { WhatsNewDialog } from "./whats-new";

export function SeekerAccountMenu({
  items,
  admin,
  ...props
}: ComponentProps<typeof AccountMenu> & { admin?: AccountMenuItem }) {
  const [open, setOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);
  const news: AccountMenuItem = {
    label: "What's New",
    icon: <ConfettiIcon aria-hidden className="size-4" />,
    onSelect: () => setNewsOpen(true),
  };
  const feedback: AccountMenuItem = {
    label: "Send Feedback",
    icon: <ChatCircleTextIcon aria-hidden className="size-4" />,
    onSelect: () => setOpen(true),
  };

  return (
    <>
      <AccountMenu {...props} items={[...items, news, feedback, ...(admin ? [admin] : [])]} />
      <FeedbackDialog open={open} onOpenChange={setOpen} />
      <WhatsNewDialog open={newsOpen} onOpenChange={setNewsOpen} />
    </>
  );
}
