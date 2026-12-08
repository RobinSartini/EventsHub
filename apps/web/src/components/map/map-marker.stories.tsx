import type { Meta, StoryObj } from "@storybook/react-vite";

import { MapMarker } from "./map-marker";

const meta = {
  component: MapMarker,
  args: { name: "Soirée jazz", label: "12 €", selected: false },
} satisfies Meta<typeof MapMarker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "Prix" };

export const Selected: Story = { name: "Choisi", args: { selected: true } };
