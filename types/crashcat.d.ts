declare module 'crashcat' {
	export type Vec3 = [ number, number, number ];
	export type Quat = [ number, number, number, number ];

	export interface World {
		_OL_MOVING: number;
		_OL_STATIC: number;
	}

	export interface RigidBodyHandle {
		position: Vec3;
		motionProperties: {
			linearVelocity: Vec3;
			angularVelocity: Vec3;
		};
	}

	export const rigidBody: {
		create( world: World, options: Record<string, unknown> ): RigidBodyHandle;
		remove( world: World, body: RigidBodyHandle ): boolean;
		setPosition( world: World, body: RigidBodyHandle, pos: Vec3, activate?: boolean ): void;
		setLinearVelocity( world: World, body: RigidBodyHandle, vel: Vec3 ): void;
		setAngularVelocity( world: World, body: RigidBodyHandle, vel: Vec3 ): void;
		clearForces( body: RigidBodyHandle ): void;
	};
	export const box: { create( options: Record<string, unknown> ): unknown };
	export const sphere: { create( options: Record<string, unknown> ): unknown };
	export const MotionType: { STATIC: number; DYNAMIC: number };
	export const MotionQuality: { LINEAR_CAST: number };

	export function createWorldSettings(): Record<string, unknown>;
	export function createWorld( settings: Record<string, unknown> ): World;
	export function addBroadphaseLayer( settings: Record<string, unknown> ): number;
	export function addObjectLayer( settings: Record<string, unknown>, broadphase: number ): number;
	export function enableCollision( settings: Record<string, unknown>, a: number, b: number ): void;
	export function registerAll(): void;
	export function updateWorld( world: World, listener: unknown, dt: number ): void;
}
