# Run after Godot has imported the unzipped project.
extends SceneTree

func _initialize():
	var meta = JSON.parse_string(FileAccess.get_file_as_string("res://pivotpatch/sheet.json"))
	var scene = load("res://preview.tscn").instantiate()
	assert(scene is AnimatedSprite2D)
	get_root().add_child(scene)
	assert(not scene.centered)
	assert(scene.offset == -Vector2(meta.pivot.x, meta.pivot.y))
	assert(scene.autoplay == meta.animations[0].name)
	var sprites = scene.sprite_frames
	assert(sprites.get_animation_names().size() == meta.animations.size())
	for clip in meta.animations:
		assert(sprites.get_frame_count(clip.name) == int(clip.count))
		assert(sprites.get_animation_loop(clip.name))
		assert(sprites.get_animation_speed(clip.name) == meta.fps)
		for i in range(int(clip.count)):
			var tex = sprites.get_frame_texture(clip.name, i)
			var expected = meta.frames[int(clip.start) + i]
			assert(sprites.get_frame_duration(clip.name, i) == expected.get("hold", 1))
			assert(tex is AtlasTexture)
			assert(tex.atlas.get_width() == int(meta.cell.width * meta.columns))
			assert(tex.atlas.get_height() == int(meta.cell.height * meta.rows))
			assert(tex.region == Rect2(expected.x, expected.y, expected.width, expected.height))
	print("PASS: ", meta.frames.size(), " frames, ", meta.animations.size(), " animations, offset ", scene.offset)
	quit()
