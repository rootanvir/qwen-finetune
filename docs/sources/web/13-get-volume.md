# Get-Volume (Storage)

Source: https://learn.microsoft.com/en-us/powershell/module/storage/get-volume?view=windowsserver2025-ps
Downloaded: 2026-12-24 (official Microsoft Learn page; HTML converted to text)

---

# Get-Volume

Module:

Storage Module

Gets the specified Volume object, or all Volume objects if no filter is provided.

## Syntax

### ByDriveLetter (Default)

```
Get-Volume
    [[-DriveLetter] <Char[]>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ById

```
Get-Volume
    [-ObjectId <String[]>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByUniqueId

```
Get-Volume
    [-UniqueId <String[]>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByPaths

```
Get-Volume
    [-Path <String[]>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByLabel

```
Get-Volume
    [-FileSystemLabel <String[]>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByPartition

```
Get-Volume
    [-Partition <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByDiskImage

```
Get-Volume
    [-DiskImage <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByStorageSubSystem

```
Get-Volume
    [-StorageSubSystem <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByStoragePool

```
Get-Volume
    [-StoragePool <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByStorageNode

```
Get-Volume
    [-StorageNode <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByStorageFileServer

```
Get-Volume
    [-StorageFileServer <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByFileShare

```
Get-Volume
    [-FileShare <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByStorageJob

```
Get-Volume
    [-StorageJob <CimInstance>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

### ByFilePath

```
Get-Volume
    [-FilePath <String>]
    [-CimSession <CimSession[]>]
    [-ThrottleLimit <Int32>]
    [-AsJob]
    [<CommonParameters>]
```

## Description

The Get-Volume cmdlet will return a Volume object or a set of Volume objects that match the specified criteria.

Note: Dynamic volumes are supported only by the following cmdlets:
Repair-Volume (chkdsk), Optimize-Volume (defrag), and Format-Volume (format) on basic disks and storage spaces.

## Examples

### Example 1: Get all volumes

```
PS C:\>Get-Volume
```

This example returns all volumes on all partitions, on all disks.

### Example 2: Get the volume for a particular drive letter

```
PS C:\>Get-Volume -DriveLetter C
DriveLetter         FileSystemLabel     FileSystem          HealthStatus              SizeRemaining                Size
-----------         ---------------     ----------          ------------              -------------                ----
C                                       NTFS                Healthy                        23.61 GB           465.42 GB
```

This example gets the Volume object for drive letter C.

## Parameters

### -AsJob

Runs the cmdlet as a background job. Use this parameter to run commands that take a long time to complete.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -CimSession

Runs the cmdlet in a remote session or on a remote computer.
Enter a computer name or a session object, such as the output of a New-CimSession or Get-CimSession cmdlet.
The default is the current session on the local computer.

#### Parameter properties

Type: |
CimSession[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | Session |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -DiskImage

Gets the volume associated with the specified DiskImage object.
Enter a DiskImage CIM object, which is returned by the Get-DiskImage cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByDiskImage

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -DriveLetter

Gets the volume(s) with the specified drive letter(s).
Separate multiple drive letters with commas.x

#### Parameter properties

Type: |
Char[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByDriveLetter

Position: | 0 |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -FilePath

Specifies the full path of a file.
The cmdlet gets the volume for the file path that you specify.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | FullName |

#### Parameter sets

ByFilePath

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -FileShare

Specifies file shares associated with the volumes to get.
To obtain a FileShare object, use the Get-FileShare cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByFileShare

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -FileSystemLabel

Gets the volume with the specified label.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByLabel

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -ObjectId

Gets the volume with the specified ObjectID.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | Id |

#### Parameter sets

ById

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -Partition

Gets the volume associated with the specified Partition object.
Enter a Partition CIM object, which is returned by the Get-Partition cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByPartition

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Path

Gets the volume with the specified path.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByPaths

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -StorageFileServer

Specifies a storage file server which hosts volumes to get.
To obtain a StorageFileServer, use the Get-StorageFileServer cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageFileServer

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StorageJob

Specifies a storage job associated with volumes to get.
To obtain a StorageJob object, use the Get-StorageJob cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageJob

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StorageNode

Specifies a storage node object that hosts volumes to get.
To obtain a StorageNode object, use the Get-StorageNode cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StoragePool

Specifies a storage pool that contains volumes to get.
To obtain StoragePool objects, use the Get-StoragePool cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStoragePool

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StorageSubSystem

Specifies the storage subsystem object from which to retrieve volumes.
To obtain StorageSubsystem object, the Get-StorageSubSystem cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageSubSystem

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -ThrottleLimit

Specifies the maximum number of concurrent operations that can be established to run the cmdlet.
If this parameter is omitted or a value of 0 is entered, then Windows PowerShell® calculates an optimum throttle limit for the cmdlet based on the number of CIM cmdlets that are running on the computer.
The throttle limit applies only to the current cmdlet, not to the session or to the computer.

#### Parameter properties

Type: | Int32
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -UniqueId

Specifies the ID of the volume to get.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### CommonParameters

This cmdlet supports the common parameters: -Debug, -ErrorAction, -ErrorVariable,
-InformationAction, -InformationVariable, -OutBuffer, -OutVariable, -PipelineVariable,
-ProgressAction, -Verbose, -WarningAction, and -WarningVariable. For more information, see
about_CommonParameters.

## Inputs

### CimInstance

You can use the pipeline operator to pass a DiskImage object to the DiskImage parameter.

### CimInstance

You can use the pipeline operator to pass a Partition object to the Partition parameter.

### CimInstance

You can use the pipeline operator to pass a Volume object to the ObjectId parameter.

## Outputs

### CimInstance

This cmdlet returns one or more objects that represent the specified volume(s).

## Notes

- When used in Failover Cluster, cmdlets from the Storage module operate on cluster level (all servers in the cluster).

## Related Links

- Get-Disk

- Get-FileShare

- Get-Partition

- Get-StorageFileServer

- Get-StorageJob

- Get-StoragePool

- Get-StorageSubSystem

- Format-Volume

- Optimize-Volume

- Repair-Volume

- Set-Volume

## Feedback

Was this page helpful?

No

Need help with this topic?

Want to try using Ask Learn to clarify or guide you through this topic?
