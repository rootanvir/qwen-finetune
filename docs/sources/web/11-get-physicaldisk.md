# Get-PhysicalDisk (Storage)

Source: https://learn.microsoft.com/en-us/powershell/module/storage/get-physicaldisk?view=windowsserver2025-ps
Downloaded: 2026-12-24 (official Microsoft Learn page; HTML converted to text)

---

# Get-PhysicalDisk

Module:

Storage Module

Gets a list of all PhysicalDisk objects visible across any available Storage Management Providers, or optionally a filtered list.

## Syntax

### ByUniqueId (Default)

```
Get-PhysicalDisk
    [-UniqueId <String>]
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByObjectId

```
Get-PhysicalDisk
    [-ObjectId <String>]
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByName

```
Get-PhysicalDisk
    [[-FriendlyName] <String>]
    [[-SerialNumber] <String>]
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByInputObject

```
Get-PhysicalDisk
    -InputObject <CimInstance>
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByStorageSubsystem

```
Get-PhysicalDisk
    -StorageSubsystem <CimInstance>
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByStorageEnclosure

```
Get-PhysicalDisk
    -StorageEnclosure <CimInstance>
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByStorageNode

```
Get-PhysicalDisk
    -StorageNode <CimInstance>
    [-PhysicallyConnected]
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByStoragePool

```
Get-PhysicalDisk
    -StoragePool <CimInstance>
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

### ByVirtualDisk

```
Get-PhysicalDisk
    -VirtualDisk <CimInstance>
    [-VirtualRangeMin <UInt64>]
    [-VirtualRangeMax <UInt64>]
    [-HasAllocations <Boolean>]
    [-SelectedForUse <Boolean>]
    [-NoRedundancy]
    [-Usage <PhysicalDiskUsage>]
    [-Description <String>]
    [-Manufacturer <String>]
    [-Model <String>]
    [-CanPool <Boolean>]
    [-HealthStatus <PhysicalDiskHealthStatus>]
    [-CimSession <CimSession>]
    [<CommonParameters>]
```

## Description

The Get-PhysicalDisk cmdlet gets a list of all PhysicalDisk objects visible across any available Storage Management Providers, or optionally a filtered list of disks.

## Examples

### Example 1: Getting all physical disks

```
PS C:\> Get-PhysicalDisk
FriendlyName        CanPool            OperationalStatus   HealthStatus        Usage                              Size
------------        --------            -----------------   ------------        -----                              ----
PhysicalDisk4       False               OK                  Healthy             Data Store                        25 GB
```

This example returns an array of all PhysicalDisk objects present in the computer.
A storage management provider is required to manage physical disks.

### Example 2: Getting all physical disks eligible for adding to a storage pool

```
PS C:\>Get-PhysicalDisk -CanPool $True
```

This example returns an array of PhysicalDisk objects that are available for adding to a storage pool (they are in a primordial pool).

## Parameters

### -CanPool

Gets physical disks that are available for use in a storage pool.

#### Parameter properties

Type: | Boolean
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByObjectId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByName

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageSubsystem

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageEnclosure

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStoragePool

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByVirtualDisk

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

Type: | CimSession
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

### -Description

Gets the physical disks that contain the specified description.
Enter a description or use wildcard characters to enter a description pattern.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByObjectId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByName

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageSubsystem

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageEnclosure

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStoragePool

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -FriendlyName

Gets the physical disk with the specified friendly name.
Enter a friendly name or use wildcard characters to enter a name pattern.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByName

Position: | 0 |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -HasAllocations

Indicates whether the cmdlet gets a list of physical disks that host the extents of the virtual disk that you specify by using the VirtualDisk parameter.

#### Parameter properties

Type: | Boolean
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -HealthStatus

Specifies the health status of physical disks.
The acceptable values for this parameter are:

- Healthy

- Unhealthy

- Unknown

- Warning

#### Parameter properties

Type: | PhysicalDiskHealthStatus
|

Default value: | None |

Accepted values: | Healthy, Warning, Unhealthy, Unknown |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByObjectId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByName

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageSubsystem

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageEnclosure

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStoragePool

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -InputObject

Specifies the input object that is used in a pipeline command.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByInputObject

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Manufacturer

Gets the physical disks with the specified manufacturer.
Enter a manufacturer string or use wildcard characters to enter a pattern.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByObjectId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByName

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageSubsystem

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageEnclosure

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStoragePool

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Model

Gets the physical disks of the specified model.
Enter a model string or use wildcard characters to enter a pattern.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByObjectId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByName

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageSubsystem

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageEnclosure

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStoragePool

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -NoRedundancy

Indicates that this cmdlet gets physical disks that contain the last remaining copy of the data of a virtual disk.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -ObjectId

Specifies the ID of the physical disk to get.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | PhysicalDiskObjectId |

#### Parameter sets

ByObjectId

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -PhysicallyConnected

Indicates that this cmdlet gets physical disks that are physically connected to the specified storage node.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -SelectedForUse

Indicates whether the cmdlet gets a list of physical disks to host the extents that belong to the virtual disk specified by the VirtualDisk parameter.
Specify the physical disks to host the extents of a virtual disk by using the PhysicalDisksToUse parameter of the New-VirtualDisk cmdlet.

#### Parameter properties

Type: | Boolean
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -SerialNumber

Specifies the serial number of the physical disk to get.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByName

Position: | 1 |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StorageEnclosure

Specifies a storage enclosure associated with the physical disk that this cmdlet gets.
To obtain a StorageEnclosure object, use the Get-StorageEnclosure cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageEnclosure

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StorageNode

Specifies a storage node as a CimInstance object.
The cmdlet gets the physical disk connected to the node that you specify.
To obtain a storage node object, use the Get-StorageNode cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageNode

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StoragePool

Accepts a StoragePool object as input and gets the physical disks that belong to the pool.
The Storage Pool CIM object is exposed by the Get-StoragePool cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStoragePool

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -StorageSubsystem

Specifies a storage subsystem.
This cmdlet gets physical disks attached to the storage subsystem that you specify.
To obtain a StorageSubsystem object, use the Get-StorageSubSystem cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByStorageSubsystem

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -UniqueId

Gets only the physical disks with the specified IDs.
Type one or more IDs (separated by commas), or use wildcard characters to enter a pattern.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | Id |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Usage

Specifies an allocation method or usage.
This cmdlet gets the physical disks that have the specified allocation method.
The acceptable values for this parameter are:

- AutoSelect

- HotSpare

- Journal

- ManualSelect

- Retired

- Unknown

#### Parameter properties

Type: | PhysicalDiskUsage
|

Default value: | None |

Accepted values: | Unknown, AutoSelect, ManualSelect, HotSpare, Retired, Journal |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByUniqueId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByObjectId

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByName

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageSubsystem

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageEnclosure

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStorageNode

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByStoragePool

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -VirtualDisk

Accepts a VirtualDisk object as input and gets the physical disks used by the virtual disk.
The VirtualDisk object is exposed by the Get-VirtualDisk cmdlet.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByVirtualDisk

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -VirtualRangeMax

This parameter is reserved for future use.

#### Parameter properties

Type: | UInt64
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -VirtualRangeMin

This parameter is reserved for future use.

#### Parameter properties

Type: | UInt64
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ByVirtualDisk

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### CommonParameters

This cmdlet supports the common parameters: -Debug, -ErrorAction, -ErrorVariable,
-InformationAction, -InformationVariable, -OutBuffer, -OutVariable, -PipelineVariable,
-ProgressAction, -Verbose, -WarningAction, and -WarningVariable. For more information, see
about_CommonParameters.

## Inputs

### CimInstance

You can use the pipeline operator to pass an MSFT_StoragePool object to the StoragePool parameter.

### CimInstance

You can use the pipeline operator to pass an MSFT_StorageSubsystem object to the StorageSubsystem parameter.

### CimInstance

You can use the pipeline operator to pass an MSFT_VirtualDisk object to the VirtualDisk parameter.

## Outputs

### CimInstance

The Get-PhysicalDisk cmdlet returns objects that represent physical disks.

## Notes

- When used in Failover Cluster, cmdlets from the Storage module operate on cluster level (all servers in the cluster).

## Related Links

- Add-PhysicalDisk

- Get-StorageEnclosure

- Get-StoragePool

- Get-StorageSubSystem

- New-StoragePool

- Remove-PhysicalDisk

- Reset-PhysicalDisk

- Set-PhysicalDisk

- New-VirtualDisk

- Get-StorageNode

## Feedback

Was this page helpful?

No

Need help with this topic?

Want to try using Ask Learn to clarify or guide you through this topic?
