import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AssetEntity } from "../database/entities/asset.entity";
import { assetIdOfObjectPath } from "../storage/object-store/object-keys";
import {
  configuredPublicObjectBaseUrl,
  publicObjectUrl,
} from "../storage/object-store/public-object-url";

/** A project's most recent uploads, metadata only. */
@Injectable()
export class ProjectAssetsService {
  constructor(private readonly dataSource: DataSource) {}

  async listProjectAssets(projectId: string, limit = 20) {
    const assets = await this.dataSource.manager.find(AssetEntity, {
      where: { projectId },
      select: {
        id: true,
        objectKey: true,
        filename: true,
        mimeType: true,
        size: true,
        kind: true,
        taskId: true,
        createdAt: true,
      },
      order: { createdAt: "DESC" },
      take: limit,
    });
    const baseUrl = configuredPublicObjectBaseUrl();
    return assets.map(({ objectKey, ...asset }) => ({
      ...asset,
      // Files stored before uploads were public lack the headers that keep
      // S3 from rendering them, so they stay behind the asset route (null).
      url:
        baseUrl && assetIdOfObjectPath(objectKey) === asset.id
          ? publicObjectUrl(objectKey, baseUrl)
          : null,
    }));
  }
}
