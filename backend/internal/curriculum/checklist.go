package curriculum

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"unicode"

	"gls_fik/backend/internal/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

//go:embed checklist.json
var source []byte

var document struct {
	Version string `json:"version"`
	Levels  []struct {
		CategoryID string                     `json:"categoryId"`
		Level      int                        `json:"level"`
		Items      []model.VideoChecklistItem `json:"items"`
	} `json:"levels"`
}

func init() {
	if err := json.Unmarshal(source, &document); err != nil {
		panic(err)
	}
	for _, level := range document.Levels {
		var total float64
		for _, item := range level.Items {
			if item.Points == nil {
				panic("curriculum weight missing")
			}
			total += *item.Points
		}
		if math.Abs(total-10) > .0001 {
			panic(fmt.Sprintf("invalid curriculum total: %s/%d", level.CategoryID, level.Level))
		}
	}
}

func Version() string { return document.Version }

func Level(value string, episode int) int {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "level 1", "foundation", "beginner", "dasar", "1":
		return 1
	case "level 2", "intermediate", "menengah", "2":
		return 2
	case "level 3", "advanced", "mahir", "3":
		return 3
	}
	if strings.TrimSpace(value) == "" && episode >= 1 && episode <= 3 {
		return episode
	}
	return 0
}

func normalized(name string) string {
	key := strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, name)
	key = strings.NewReplacer("tahan", "", "2sec", "2detik", "3x", "3kali", "assistantbycoach", "dibantucoach").Replace(key)
	return strings.TrimPrefix(key, "from")
}

// Preserve existing item IDs when the technique already exists, so its personal notes stay attached.
func Definitions(video model.Video, existing []model.VideoChecklistItem) ([]model.VideoChecklistItem, bool) {
	for _, level := range document.Levels {
		if level.CategoryID != video.CategoryID || level.Level != Level(video.Level, video.EpisodeNum) {
			continue
		}
		items := make([]model.VideoChecklistItem, 0, len(level.Items))
		used := map[string]bool{}
		for i, definition := range level.Items {
			item := definition
			item.VideoID, item.Order = video.ID, i
			for _, old := range existing {
				same := old.ID == definition.ID || normalized(old.Name) == normalized(definition.Name)
				if video.CategoryID == "cat-ph" && strings.Contains(strings.ToLower(old.Name), "circle") {
					same = true
				}
				if same && !used[old.ID] {
					item.ID = old.ID
					used[old.ID] = true
					break
				}
			}
			items = append(items, item)
		}
		return items, true
	}
	return nil, false
}

func SyncVideo(tx *gorm.DB, video *model.Video) (bool, error) {
	var existing []model.VideoChecklistItem
	if err := tx.Where("video_id = ?", video.ID).Find(&existing).Error; err != nil {
		return false, err
	}
	items, known := Definitions(*video, existing)
	if !known {
		return false, nil
	}
	ids := make([]string, 0, len(items))
	for _, item := range items {
		ids = append(ids, item.ID)
	}
	if err := tx.Where("video_id = ? AND id NOT IN ?", video.ID, ids).Delete(&model.VideoChecklistItem{}).Error; err != nil {
		return true, err
	}
	if err := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "video_id"}, {Name: "id"}}, DoUpdates: clause.AssignmentColumns([]string{"name", "order", "points"})}).Create(&items).Error; err != nil {
		return true, err
	}
	video.ChecklistItems = items
	video.ChecklistVersion = document.Version
	video.ChecklistInitialized = true
	return true, tx.Model(video).Omit("ChecklistItems").Updates(map[string]any{"checklist_version": document.Version, "checklist_initialized": true}).Error
}

func ItemPoints(points *float64, count int) float64 {
	if points != nil {
		return *points
	}
	if count > 0 {
		return 10 / float64(count)
	}
	return 0
}
