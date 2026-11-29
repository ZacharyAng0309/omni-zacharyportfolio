export interface InteractiveAct {
  setHoveredProp?(subTargetId: string | null): void;
  dispose(): void;
}
