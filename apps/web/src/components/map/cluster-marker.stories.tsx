import type { Meta, StoryObj } from "@storybook/react-vite";

import { ClusterMarker } from "./cluster-marker";

const meta = {
  component: ClusterMarker,
  args: { count: 4 },
} satisfies Meta<typeof ClusterMarker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "Par défaut" };
