// Mutable live values written by 3D components, read by the stats ticker (avoids re-rendering React every frame)
export const live = { vehicles: 0, avgSpeed: 0, congestion: 0, trainsMoving: 0, paxHour: 0 }
