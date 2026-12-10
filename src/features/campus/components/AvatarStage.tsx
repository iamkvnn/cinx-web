import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Avatar } from "../scene/avatar";
import type { AvatarLook } from "../scene/look";
import { isoTheme } from "../scene/theme";

/** The viewer's character turning slowly on a grass disc; `size` in CSS pixels. */
export function AvatarStage({ look, size = 96, className }: { look: AvatarLook; size?: number; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const theme = useMemo(() => isoTheme(), []);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(size, size);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(theme.hemi.sky, theme.hemi.ground, 1.5));
    const sun = new THREE.DirectionalLight("#ffffff", 2.4);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const avatar = new Avatar(theme, " ", look);
    scene.add(avatar.root);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.16, 28), theme.material(theme.colors.grass));
    base.position.y = -0.08;
    scene.add(base);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 1.7, 5.4);
    camera.lookAt(0, 0.85, 0);
    const clock = new THREE.Clock();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setAnimationLoop(() => {
      const dt = clock.getDelta();
      if (!still) avatar.root.rotation.y += dt * 0.8;
      // beyond name range: the name is printed beside the stage
      avatar.update(dt, 25);
      renderer.render(scene, camera);
    });
    return () => {
      renderer.setAnimationLoop(null);
      avatar.dispose();
      base.geometry.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [look, size, theme]);

  return <div ref={host} className={className} style={{ width: size, height: size }} aria-hidden />;
}
