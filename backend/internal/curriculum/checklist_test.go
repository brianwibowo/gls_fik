package curriculum

import (
	"gls_fik/backend/internal/model"
	"testing"
)

func TestEveryWordLevelHasExactWeights(t *testing.T) {
	expected := map[string][][]float64{
		"cat-fx": {{1, 2, 2, 2, 1, 2}, {.5, .5, 2, .5, .5, 2, 2, 2}, {.5, 1, .5, 2, 2, 1, 1, 2}},
		"cat-ph": {{10}, {10}, {10}},
		"cat-sr": {{1, 2, 2, 2, 2, 1}, {1, 2, 1, 2, 2, 1, 1}, {1, 2, 1, 1, 1, 2, 1, 1}},
		"cat-vt": {{10}, {10}, {10}},
		"cat-pb": {{2, 2, 2, 2, 2}, {1, 3, 2, 3, 1}, {3, 1, 2, 3, 1}},
		"cat-hb": {{2, 2, 2, 2, 2}, {2, 1, 3, 2, 2}, {2, 1, 3, 1, 2, 1}},
	}
	count := 0
	for category, levels := range expected {
		for index, weights := range levels {
			video := model.Video{ID: "video", CategoryID: category, Level: []string{"Level 1", "Level 2", "Level 3"}[index]}
			items, ok := Definitions(video, nil)
			if !ok || len(items) != len(weights) {
				t.Fatalf("%s/%d wrong checklist size", category, index+1)
			}
			total := 0.0
			for i, item := range items {
				if item.Points == nil || *item.Points != weights[i] || item.Name == "" || item.Order != i {
					t.Fatalf("%s/%d item %d mismatches Word", category, index+1, i+1)
				}
				total += *item.Points
			}
			if total != 10 {
				t.Fatalf("%s/%d total = %v", category, index+1, total)
			}
			count += len(items)
		}
	}
	if count != 80 {
		t.Fatalf("got %d Word items", count)
	}
}

func TestDefinitionsPreserveExistingTechniqueIDs(t *testing.T) {
	items, _ := Definitions(model.Video{CategoryID: "cat-fx", Level: "Dasar"}, []model.VideoChecklistItem{{ID: "existing-balance", Name: "Single Leg Balance – tahan 2 detik"}})
	if items[0].ID != "existing-balance" || *items[0].Points != 1 {
		t.Fatal("matching technique lost identity or weight")
	}
	if _, ok := Definitions(model.Video{CategoryID: "custom", Level: "Level 1"}, nil); ok {
		t.Fatal("custom apparatus received incorrect Word checklist")
	}
	legacy := []struct {
		category, level, oldName, id string
		index                        int
	}{
		{"cat-pb", "Level 1", "L sit – 2 sec", "old-lsit", 2},
		{"cat-pb", "Level 2", "From upper arm support to straddle", "old-support", 1},
		{"cat-sr", "Level 3", "Support Hold (Assistant by coach)", "old-assisted-hold", 2},
		{"cat-hb", "Level 2", "Glide to basic swing – 3x", "old-glide", 3},
	}
	for _, example := range legacy {
		items, _ := Definitions(model.Video{CategoryID: example.category, Level: example.level}, []model.VideoChecklistItem{{ID: example.id, Name: example.oldName}})
		if items[example.index].ID != example.id {
			t.Fatalf("lost legacy equivalent %s", example.oldName)
		}
	}
}

func TestWeightedScoreAndLegacyRoutineRebase(t *testing.T) {
	video := model.Video{CategoryID: "cat-fx", Level: "Level 1"}
	definitions, _ := Definitions(video, nil)
	report := model.AthleteReport{ID: "report", CategoryID: "cat-fx", Items: []model.AthleteReportItem{{ItemID: definitions[0].ID, Name: definitions[0].Name, Status: "understood", Note: "tetap"}, {ItemID: definitions[1].ID, Name: definitions[1].Name, Status: "understood"}}}
	if !RebaseReport(&report, video) {
		t.Fatal("expected supported Word report")
	}
	earned, maximum, percentage := ReportScore(report.Items)
	if earned != 3 || maximum != 10 || percentage != 30 || report.MasteredCount != 2 || report.Items[0].Note != "tetap" {
		t.Fatalf("incorrect weighted result: %v / %v, %v%%", earned, maximum, percentage)
	}
	vt := model.AthleteReport{ID: "vault", CategoryID: "cat-vt", Items: []model.AthleteReportItem{{ItemID: "run", Name: "Controlled Run", Status: "understood", Note: "lari"}, {ItemID: "landing", Name: "Controlled Landing", Status: "pending", Note: "mendarat"}}}
	if !RebaseReport(&vt, model.Video{CategoryID: "cat-vt", Level: "Level 1"}) || len(vt.Items) != 1 || vt.Percentage != 0 || vt.Items[0].Note == "" {
		t.Fatal("partially mastered old phases must not grant whole vault routine")
	}
	vt.Items[0].Status = "understood"
	ApplyReportScore(&vt)
	if vt.Percentage != 100 {
		t.Fatal("mastered vault must earn 10 / 10")
	}
}
