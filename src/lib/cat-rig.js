import { Quaternion, Vector3 } from "three";

const UP = new Vector3(0, 1, 0);
const STRIDE = .64;
const STANCE = .66;

export function createCatGait(stage, body, rig) {
  const localRotation = body.getWorldQuaternion(new Quaternion()).invert();
  const legs = [
    [rig.blUp, rig.blLo, rig.blFt, 0, false],
    [rig.flUp, rig.flLo, rig.flFt, .24, true],
    [rig.brUp, rig.brLo, rig.brFt, .50, false],
    [rig.frUp, rig.frLo, rig.frFt, .74, true],
  ].filter(([upper, lower, paw]) => upper && lower && paw).map(([upper, lower, paw, offset, front]) => ({
    upper, lower, paw, offset, front,
    rest: body.worldToLocal(paw.getWorldPosition(new Vector3())),
    restRotation: localRotation.clone().multiply(paw.getWorldQuaternion(new Quaternion())),
  }));

  const root = new Vector3(), joint = new Vector3(), end = new Vector3();
  const target = new Vector3(), along = new Vector3(), bend = new Vector3(), knee = new Vector3();
  const before = new Vector3(), after = new Vector3();
  const yaw = new Quaternion(), facing = new Quaternion();
  const rotation = new Quaternion(), parent = new Quaternion(), parentInverse = new Quaternion();

  function aim(bone, pivot, oldPoint, newPoint) {
    before.subVectors(oldPoint, pivot).normalize();
    after.subVectors(newPoint, pivot).normalize();
    rotation.setFromUnitVectors(before, after);
    bone.parent.getWorldQuaternion(parent);
    bone.quaternion.premultiply(parentInverse.copy(parent).invert().multiply(rotation).multiply(parent));
  }

  function solve(leg, weight) {
    const {upper, lower, paw} = leg;
    upper.getWorldPosition(root);
    lower.getWorldPosition(joint);
    paw.getWorldPosition(end);
    target.lerp(end, 1 - weight);

    const first = root.distanceTo(joint);
    const second = joint.distanceTo(end);
    const reach = root.distanceTo(target);
    if (reach < 1e-5 || first < 1e-5 || second < 1e-5) return;
    const d = Math.max(Math.abs(first - second) + .0001, Math.min(first + second - .0001, reach));
    along.subVectors(target, root).divideScalar(reach);

    // The elbow and hock bend towards the rear of the cat in the sagittal plane.
    bend.set(-1, 0, leg.rest.z * .45).applyQuaternion(facing);
    bend.addScaledVector(along, -bend.dot(along)).normalize();
    const length = (first * first - second * second + d * d) / (2 * d);
    knee.copy(root).addScaledVector(along, length).addScaledVector(bend, Math.sqrt(Math.max(0, first * first - length * length)));
    target.copy(root).addScaledVector(along, d);

    aim(upper, root, joint, knee);
    lower.getWorldPosition(joint);
    paw.getWorldPosition(end);
    aim(lower, joint, end, target);

    paw.parent.getWorldQuaternion(parent).invert();
    rotation.copy(parent).multiply(facing).multiply(leg.restRotation);
    paw.quaternion.slerp(rotation, weight);
  }

  return function poseFeet({distance, ground, walk, front = 1, rear = 1, rearLift = 0, reach = 0}) {
    yaw.setFromAxisAngle(UP, body.rotation.y);
    stage.getWorldQuaternion(facing).multiply(yaw);
    for (const leg of legs) {
      const weight = leg.front ? front * (leg.paw === rig.flFt ? 1 - reach : 1) : rear;
      if (weight <= .001) continue;
      const phase = (distance / STRIDE + leg.offset) % 1;
      const swing = Math.max(0, (phase - STANCE) / (1 - STANCE));
      const rebound = swing * swing * (3 - 2 * swing);
      const advance = phase < STANCE ? STRIDE * (STANCE / 2 - phase) : STRIDE * STANCE * (rebound - .5);
      const lift = Math.sin(swing * Math.PI) ** 2 * (leg.front ? .085 : .069);

      target.copy(leg.rest);
      target.x += advance * walk;
      target.y = 0;
      target.applyQuaternion(yaw).add(body.position);
      target.y = ground + leg.rest.y + lift * walk + (leg.front ? 0 : rearLift);
      target.applyMatrix4(stage.matrixWorld);
      solve(leg, weight);
    }
  };
}
